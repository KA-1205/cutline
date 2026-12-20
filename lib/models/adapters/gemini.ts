import { GEMINI_FILES_PREFIX } from '@/lib/config';
import { isAbortError } from '@/lib/errors';
import { safeFetch } from '@/lib/http';
import type { ModelProfile, Section } from '@/lib/schemas';
import { buildAnalyzerPrompt, buildWriterPrompt } from '../prompts';
import { parseJsonFence } from '../retry';
import {
  AdapterError,
  type AnalyzeInput,
  type ModelAdapter,
  type UploadSession,
  type WriteCopyInput,
} from '../types';

// SI-1, FR-VID-04..06, FR-GEN-01, FR-CFG-04: Google Gemini adapter.

const GEMINI_BASE = 'https://generativelanguage.googleapis.com';
const FILE_POLL_INTERVAL_MS = 1000;
const FILE_POLL_MAX_MS = 30_000;

interface GeminiJsonResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
    finishReason?: string;
  }>;
  promptFeedback?: {
    blockReason?: string;
  };
}

interface GeminiFileResponse {
  state?: string;
  name?: string;
  uri?: string;
}

const VIDEO_ANALYSIS_SCHEMA = {
  type: 'OBJECT',
  required: [
    'summary',
    'contentType',
    'mood',
    'genre',
    'keyMoments',
    'onScreenText',
    'audioNotes',
  ],
  properties: {
    summary: { type: 'STRING' },
    contentType: {
      type: 'STRING',
      enum: ['song', 'film', 'lyric', 'amv', 'other'],
    },
    mood: { type: 'STRING' },
    genre: { type: 'STRING' },
    keyMoments: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['time', 'note'],
        properties: {
          time: { type: 'STRING' },
          note: { type: 'STRING' },
        },
      },
    },
    onScreenText: { type: 'ARRAY', items: { type: 'STRING' } },
    audioNotes: { type: 'STRING' },
  },
};

function copySchemaForSection(section: 'all' | Section): Record<string, unknown> {
  if (section === 'titles') {
    return {
      type: 'OBJECT',
      required: ['titles'],
      properties: { titles: { type: 'ARRAY', items: { type: 'STRING' } } },
    };
  }
  if (section === 'description') {
    return {
      type: 'OBJECT',
      required: ['description'],
      properties: { description: { type: 'STRING' } },
    };
  }
  if (section === 'hashtags') {
    return {
      type: 'OBJECT',
      required: ['hashtags'],
      properties: { hashtags: { type: 'ARRAY', items: { type: 'STRING' } } },
    };
  }
  return {
    type: 'OBJECT',
    required: ['titles', 'description', 'hashtags'],
    properties: {
      titles: { type: 'ARRAY', items: { type: 'STRING' } },
      description: { type: 'STRING' },
      hashtags: { type: 'ARRAY', items: { type: 'STRING' } },
    },
  };
}

function mapHttpStatus(status: number, context: 'copy' | 'youtube' | 'upload'): AdapterError {
  if (status === 401 || status === 403) return new AdapterError('AUTH');
  if (status === 429) return new AdapterError('RATE_LIMITED');
  if (status === 503 || status === 502 || status === 504) return new AdapterError('OVERLOADED');
  if (status === 400 || status === 404 || status === 422) {
    if (context === 'youtube') return new AdapterError('VIDEO_UNAVAILABLE');
    if (context === 'upload') return new AdapterError('VIDEO_UNREADABLE');
  }
  return new AdapterError('BAD_RESPONSE');
}

function normalizeFileName(fileName: string): string {
  const trimmed = fileName.trim().replace(/^\/+/, '');
  return trimmed.startsWith('files/') ? trimmed : `files/${trimmed}`;
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new AdapterError('TIMEOUT'));
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new AdapterError('TIMEOUT'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

function extractJsonText(payload: GeminiJsonResponse): unknown {
  if (payload.promptFeedback?.blockReason) {
    throw new AdapterError('CONTENT_BLOCKED');
  }
  const candidate = payload.candidates?.[0];
  if (candidate?.finishReason === 'SAFETY' || candidate?.finishReason === 'RECITATION') {
    throw new AdapterError('CONTENT_BLOCKED');
  }
  const rawText = candidate?.content?.parts?.map((p) => p.text ?? '').join('').trim();
  if (!rawText) {
    throw new AdapterError('BAD_RESPONSE');
  }
  return parseJsonFence(rawText);
}

export class GeminiAdapter implements ModelAdapter {
  public readonly capabilities: ModelProfile['capabilities'];
  private readonly profile: ModelProfile;
  private readonly apiKey: string;
  private readonly fetchImpl?: typeof fetch;
  private readonly activeFiles = new Set<string>();

  constructor(profile: ModelProfile, apiKey: string, fetchImpl?: typeof fetch) {
    this.profile = profile;
    this.apiKey = apiKey;
    this.capabilities = profile.capabilities;
    this.fetchImpl = fetchImpl;
  }

  private async generateJson(
    parts: Array<Record<string, unknown>>,
    responseSchema: Record<string, unknown>,
    signal: AbortSignal,
    timeoutMs: number,
    context: 'copy' | 'youtube' | 'upload',
  ): Promise<unknown> {
    const endpoint = `${GEMINI_BASE}/v1beta/models/${encodeURIComponent(this.profile.model)}:generateContent`;
    const body = {
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: this.profile.temperature,
        responseMimeType: 'application/json',
        responseSchema,
        ...(this.profile.thinkingBudget !== undefined
          ? { thinkingConfig: { thinkingBudget: this.profile.thinkingBudget } }
          : {}),
      },
    };

    let response: Response;
    try {
      response = await safeFetch(
        endpoint,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': this.apiKey,
          },
          body: JSON.stringify(body),
          signal,
        },
        { timeoutMs, fetchImpl: this.fetchImpl },
      );
    } catch (err) {
      if (isAbortError(err)) throw new AdapterError('TIMEOUT');
      throw new AdapterError('BAD_RESPONSE');
    }

    if (!response.ok) {
      throw mapHttpStatus(response.status, context);
    }

    let payload: GeminiJsonResponse;
    try {
      payload = (await response.json()) as GeminiJsonResponse;
    } catch {
      throw new AdapterError('BAD_RESPONSE');
    }
    return extractJsonText(payload);
  }

  public async writeCopy(input: WriteCopyInput, opts: { signal: AbortSignal }): Promise<unknown> {
    const prompt = buildWriterPrompt(input);
    return this.generateJson(
      [{ text: prompt }],
      copySchemaForSection(input.section),
      opts.signal,
      30_000,
      'copy',
    );
  }

  private async waitForFileActive(fileName: string, signal: AbortSignal): Promise<void> {
    const resourceName = normalizeFileName(fileName);
    if (this.activeFiles.has(resourceName)) return;
    const deadline = Date.now() + FILE_POLL_MAX_MS;

    while (Date.now() <= deadline) {
      if (signal.aborted) throw new AdapterError('TIMEOUT');
      let response: Response;
      try {
        response = await safeFetch(
          `${GEMINI_BASE}/v1beta/${resourceName}`,
          {
            method: 'GET',
            headers: { 'x-goog-api-key': this.apiKey },
            signal,
          },
          { timeoutMs: 10_000, fetchImpl: this.fetchImpl },
        );
      } catch (err) {
        if (isAbortError(err)) throw new AdapterError('TIMEOUT');
        throw new AdapterError('VIDEO_UNREADABLE');
      }

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) throw new AdapterError('AUTH');
        throw new AdapterError('VIDEO_UNREADABLE');
      }

      let data: GeminiFileResponse;
      try {
        data = (await response.json()) as GeminiFileResponse;
      } catch {
        throw new AdapterError('VIDEO_UNREADABLE');
      }

      if (data.state === 'ACTIVE') {
        this.activeFiles.add(resourceName);
        return;
      }
      if (data.state === 'FAILED') throw new AdapterError('VIDEO_UNREADABLE');

      await sleep(FILE_POLL_INTERVAL_MS, signal);
    }

    throw new AdapterError('VIDEO_UNREADABLE');
  }

  public async analyzeVideo(input: AnalyzeInput, opts: { signal: AbortSignal }): Promise<unknown> {
    const prompt = buildAnalyzerPrompt();

    if (input.kind === 'upload') {
      if (!input.fileUri.startsWith(GEMINI_FILES_PREFIX)) {
        throw new AdapterError('VIDEO_UNREADABLE');
      }
      await this.waitForFileActive(input.fileName, opts.signal);
      return this.generateJson(
        [
          {
            fileData: {
              fileUri: input.fileUri,
              mimeType: input.mimeType,
            },
            videoMetadata: {
              startOffset: '0s',
              endOffset: '60s',
            },
          },
          { text: prompt },
        ],
        VIDEO_ANALYSIS_SCHEMA,
        opts.signal,
        90_000,
        'upload',
      );
    }

    return this.generateJson(
      [
        {
          fileData: {
            fileUri: input.url,
          },
          videoMetadata: {
            startOffset: '0s',
            endOffset: '60s',
          },
        },
        { text: prompt },
      ],
      VIDEO_ANALYSIS_SCHEMA,
      opts.signal,
      90_000,
      'youtube',
    );
  }

  public async createUploadSession(file: {
    fileName: string;
    mimeType: 'video/mp4' | 'video/quicktime';
    sizeBytes: number;
  }): Promise<UploadSession> {
    let response: Response;
    try {
      response = await safeFetch(
        `${GEMINI_BASE}/upload/v1beta/files`,
        {
          method: 'POST',
          headers: {
            'x-goog-api-key': this.apiKey,
            'X-Goog-Upload-Protocol': 'resumable',
            'X-Goog-Upload-Command': 'start',
            'X-Goog-Upload-Header-Content-Length': String(file.sizeBytes),
            'X-Goog-Upload-Header-Content-Type': file.mimeType,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            file: {
              display_name: file.fileName,
            },
          }),
        },
        { timeoutMs: 15_000, fetchImpl: this.fetchImpl },
      );
    } catch (err) {
      if (isAbortError(err)) throw new AdapterError('TIMEOUT');
      throw new AdapterError('BAD_RESPONSE');
    }

    if (!response.ok) {
      throw mapHttpStatus(response.status, 'upload');
    }

    const uploadUrl = response.headers.get('x-goog-upload-url');
    if (!uploadUrl) {
      throw new AdapterError('BAD_RESPONSE');
    }
    // SEC-02, FR-VID-04: never send user video bytes to an unexpected origin.
    try {
      const parsedUpload = new URL(uploadUrl);
      if (
        parsedUpload.protocol !== 'https:' ||
        parsedUpload.hostname !== 'generativelanguage.googleapis.com'
      ) {
        throw new AdapterError('BAD_RESPONSE');
      }
    } catch {
      throw new AdapterError('BAD_RESPONSE');
    }

    return {
      uploadUrl,
      method: 'POST',
      headers: {
        'X-Goog-Upload-Offset': '0',
        'X-Goog-Upload-Command': 'upload, finalize',
      },
    };
  }

  public async deleteUploadedFile(fileName: string): Promise<void> {
    const resourceName = normalizeFileName(fileName);
    this.activeFiles.delete(resourceName);
    try {
      await safeFetch(
        `${GEMINI_BASE}/v1beta/${resourceName}`,
        {
          method: 'DELETE',
          headers: { 'x-goog-api-key': this.apiKey },
        },
        { timeoutMs: 10_000, fetchImpl: this.fetchImpl },
      );
    } catch {
      // FR-VID-05: best effort delete, errors ignored.
    }
  }
}
