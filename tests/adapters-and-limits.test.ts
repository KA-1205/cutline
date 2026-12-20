import { describe, expect, it, vi } from 'vitest';
import { AppError } from '@/lib/errors';
import { readJsonBody, safeFetch } from '@/lib/http';
import { GeminiAdapter } from '@/lib/models/adapters/gemini';
import { OpenAiCompatibleAdapter } from '@/lib/models/adapters/openai-compatible';
import { buildWriterPrompt } from '@/lib/models/prompts';
import { createDeadline, parseJsonFence, runWithTransientRetry } from '@/lib/models/retry';
import { AdapterError } from '@/lib/models/types';
import type { ModelProfile } from '@/lib/schemas';

const GEMINI_PROFILE: ModelProfile = {
  provider: 'gemini',
  model: 'gemini-2.5-flash',
  apiKeyEnv: 'GEMINI_API_KEY',
  temperature: 0.7,
  thinkingBudget: 0,
  capabilities: { video: true, youtubeUrl: true, videoUpload: true, jsonSchema: true },
};

const OPENAI_PROFILE: ModelProfile = {
  provider: 'openai-compatible',
  model: 'gpt-4o-mini',
  apiKeyEnv: 'OPENAI_COMPAT_API_KEY',
  baseUrl: 'https://api.openai.com/v1',
  temperature: 0.7,
  capabilities: { video: false, youtubeUrl: false, videoUpload: false, jsonSchema: true },
};

describe('audit fixes: HTTP & security (SEC-01, SEC-02, SEC-03, SEC-06)', () => {
  it('safeFetch error message omits secret URL path and query', async () => {
    const mockFetch = vi.fn();
    await expect(
      safeFetch(
        'https://evil.com/bot12345:SECRET_TOKEN/sendMessage?token=xyz',
        {},
        { fetchImpl: mockFetch },
      ),
    ).rejects.toThrow('Blocked outbound request to disallowed host: evil.com');
    await expect(
      safeFetch(
        'https://evil.com/bot12345:SECRET_TOKEN/sendMessage?token=xyz',
        {},
        { fetchImpl: mockFetch },
      ),
    ).rejects.not.toThrow(/SECRET_TOKEN/);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('readJsonBody rejects chunked streams over 100 KB without Content-Length', async () => {
    let pulled = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += 1;
        controller.enqueue(new Uint8Array(60 * 1024));
        if (pulled >= 5) controller.close();
      },
    });
    const req = new Request('http://localhost/api/generate', {
      method: 'POST',
      body: stream,
      duplex: 'half',
    } as RequestInit & { duplex: 'half' });

    await expect(readJsonBody(req)).rejects.toBeInstanceOf(AppError);
    // Must stop as soon as total exceeds 100 KB (2 chunks = 120 KB), not drain all 5 chunks.
    expect(pulled).toBeLessThanOrEqual(2);
  });

  it('parseJsonFence strips markdown code fences and rejects invalid JSON', () => {
    expect(parseJsonFence('```json\n{"ok":true}\n```')).toEqual({ ok: true });
    expect(() => parseJsonFence('not-json')).toThrow(AdapterError);
  });

  it('runWithTransientRetry spends only one transient retry per deadline', async () => {
    vi.useFakeTimers();
    const deadline = createDeadline(30_000);
    const fn = vi.fn().mockRejectedValue(new AdapterError('RATE_LIMITED'));

    const first = runWithTransientRetry(fn, deadline, 100);
    const firstHandled = first.catch((e: unknown) => (e instanceof AdapterError ? e.code : null));
    await vi.advanceTimersByTimeAsync(150);
    expect(await firstHandled).toBe('RATE_LIMITED');
    expect(fn).toHaveBeenCalledTimes(2);

    // Second call under same deadline must NOT retry again.
    await expect(runWithTransientRetry(fn, deadline, 100)).rejects.toMatchObject({
      code: 'RATE_LIMITED',
    });
    expect(fn).toHaveBeenCalledTimes(3);

    deadline.cleanup();
    vi.useRealTimers();
  });
});

describe('audit fixes: model adapters (FR-CFG-04, FR-VID-04, FR-VID-05)', () => {
  it('GeminiAdapter rejects off-host uploadUrl from createUploadSession', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      new Response('', {
        status: 200,
        headers: { 'x-goog-upload-url': 'https://evil.example/upload' },
      }),
    );
    const adapter = new GeminiAdapter(GEMINI_PROFILE, 'key', fetchImpl as typeof fetch);
    await expect(
      adapter.createUploadSession({
        fileName: 'clip.mp4',
        mimeType: 'video/mp4',
        sizeBytes: 1024,
      }),
    ).rejects.toMatchObject({ code: 'BAD_RESPONSE' });
  });

  it('GeminiAdapter maps YouTube 404 to VIDEO_UNAVAILABLE and 401 to AUTH', async () => {
    const fetch404 = vi.fn().mockResolvedValue(new Response('nope', { status: 404 }));
    const a1 = new GeminiAdapter(GEMINI_PROFILE, 'key', fetch404 as typeof fetch);
    await expect(
      a1.analyzeVideo(
        { kind: 'youtube', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
        { signal: new AbortController().signal },
      ),
    ).rejects.toMatchObject({ code: 'VIDEO_UNAVAILABLE' });

    const fetch401 = vi.fn().mockResolvedValue(new Response('bad key', { status: 401 }));
    const a2 = new GeminiAdapter(GEMINI_PROFILE, 'key', fetch401 as typeof fetch);
    await expect(
      a2.writeCopy(
        {
          contentType: 'song',
          effectiveType: 'song',
          brief: 'test',
          analysis: null,
          voice: null,
          cap: 85,
          aim: 60,
          section: 'titles',
        },
        { signal: new AbortController().signal },
      ),
    ).rejects.toMatchObject({ code: 'AUTH' });
  });

  it('GeminiAdapter polls file state only once per uploaded file across retries', async () => {
    let getCalls = 0;
    const fetchImpl = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (init?.method === 'GET' && url.includes('/v1beta/files/abc')) {
        getCalls += 1;
        return Promise.resolve(
          new Response(JSON.stringify({ state: 'ACTIVE' }), { status: 200 }),
        );
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: '{"summary":"ok","contentType":"song","mood":"calm","genre":"pop","keyMoments":[],"onScreenText":[],"audioNotes":"none"}' }] } }],
          }),
          { status: 200 },
        ),
      );
    });

    const adapter = new GeminiAdapter(GEMINI_PROFILE, 'key', fetchImpl as typeof fetch);
    const input = {
      kind: 'upload' as const,
      fileUri: 'https://generativelanguage.googleapis.com/v1beta/files/abc',
      fileName: 'files/abc',
      mimeType: 'video/mp4' as const,
    };
    await adapter.analyzeVideo(input, { signal: new AbortController().signal });
    await adapter.analyzeVideo(input, { signal: new AbortController().signal });
    expect(getCalls).toBe(1);
  });

  it('GeminiAdapter omits thinkingConfig when thinkingBudget is undefined', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"titles":["Ok"]}' }] } }] }),
        { status: 200 },
      ),
    );
    const adapter = new GeminiAdapter(
      { ...GEMINI_PROFILE, thinkingBudget: undefined },
      'key',
      fetchImpl as typeof fetch,
    );
    await adapter.writeCopy(
      {
        contentType: 'song',
        effectiveType: 'song',
        brief: 'test',
        analysis: null,
        voice: null,
        cap: 85,
        aim: 60,
        section: 'titles',
      },
      { signal: new AbortController().signal },
    );
    const sentBody = JSON.parse(String(fetchImpl.mock.calls[0]?.[1]?.body)) as {
      generationConfig: Record<string, unknown>;
    };
    expect('thinkingConfig' in sentBody.generationConfig).toBe(false);
  });

  it('buildWriterPrompt forbids underscores and prioritizes lyrical hashtags in first 3', () => {
    const prompt = buildWriterPrompt({
      contentType: 'song',
      effectiveType: 'song',
      brief: 'Hook: "sammi meri waar"',
      analysis: null,
      voice: null,
      cap: 85,
      aim: 60,
      section: 'hashtags',
    });
    expect(prompt).toMatch(/Do NOT use underscores/i);
    expect(prompt).toMatch(/first 3 slots/i);
  });

  it('OpenAiCompatibleAdapter parses fenced JSON and maps content_filter', async () => {
    const fetchOk = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: { content: '```json\n{"titles":["One"]}\n```' },
              finish_reason: 'stop',
            },
          ],
        }),
        { status: 200 },
      ),
    );
    const adapter = new OpenAiCompatibleAdapter(OPENAI_PROFILE, 'key', fetchOk as typeof fetch);
    const res = await adapter.writeCopy(
      {
        contentType: 'song',
        effectiveType: 'song',
        brief: 'test',
        analysis: null,
        voice: null,
        cap: 85,
        aim: 60,
        section: 'titles',
      },
      { signal: new AbortController().signal },
    );
    expect(res).toEqual({ titles: ['One'] });

    const fetchBlocked = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ choices: [{ finish_reason: 'content_filter', message: { content: '' } }] }),
        { status: 200 },
      ),
    );
    const blockedAdapter = new OpenAiCompatibleAdapter(
      OPENAI_PROFILE,
      'key',
      fetchBlocked as typeof fetch,
    );
    await expect(
      blockedAdapter.writeCopy(
        {
          contentType: 'song',
          effectiveType: 'song',
          brief: 'test',
          analysis: null,
          voice: null,
          cap: 85,
          aim: 60,
          section: 'titles',
        },
        { signal: new AbortController().signal },
      ),
    ).rejects.toMatchObject({ code: 'CONTENT_BLOCKED' });
  });
});
