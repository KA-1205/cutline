import { isAbortError } from '@/lib/errors';
import { safeFetch } from '@/lib/http';
import type { ModelProfile } from '@/lib/schemas';
import { buildWriterPrompt } from '../prompts';
import { parseJsonFence } from '../retry';
import { AdapterError, type ModelAdapter, type WriteCopyInput } from '../types';

// SI-2, FR-CFG-02..04: OpenAI-compatible chat completions adapter (copyWriter role only).

interface ChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
    finish_reason?: string;
  }>;
}

export class OpenAiCompatibleAdapter implements ModelAdapter {
  public readonly capabilities: ModelProfile['capabilities'];
  private readonly profile: ModelProfile;
  private readonly apiKey: string;
  private readonly fetchImpl?: typeof fetch;

  constructor(profile: ModelProfile, apiKey: string, fetchImpl?: typeof fetch) {
    this.profile = profile;
    this.apiKey = apiKey;
    this.capabilities = profile.capabilities;
    this.fetchImpl = fetchImpl;
  }

  public async writeCopy(input: WriteCopyInput, opts: { signal: AbortSignal }): Promise<unknown> {
    if (!this.profile.baseUrl) {
      throw new AdapterError('AUTH');
    }

    let baseParsed: URL;
    try {
      baseParsed = new URL(this.profile.baseUrl);
    } catch {
      throw new AdapterError('AUTH');
    }
    if (baseParsed.protocol !== 'https:') {
      throw new AdapterError('AUTH');
    }

    const endpoint = `${this.profile.baseUrl.replace(/\/+$/, '')}/chat/completions`;
    const prompt = buildWriterPrompt(input);

    let response: Response;
    try {
      response = await safeFetch(
        endpoint,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.apiKey}`,
          },
          body: JSON.stringify({
            model: this.profile.model,
            temperature: this.profile.temperature,
            response_format: { type: 'json_object' },
            messages: [
              {
                role: 'system',
                content: 'Return valid JSON only matching the requested schema.',
              },
              {
                role: 'user',
                content: prompt,
              },
            ],
          }),
          signal: opts.signal,
        },
        {
          extraHosts: [baseParsed.hostname.toLowerCase()],
          timeoutMs: 30_000,
          fetchImpl: this.fetchImpl,
        },
      );
    } catch (err) {
      if (isAbortError(err)) throw new AdapterError('TIMEOUT');
      throw new AdapterError('BAD_RESPONSE');
    }

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) throw new AdapterError('AUTH');
      if (response.status === 429) throw new AdapterError('RATE_LIMITED');
      if (response.status === 503 || response.status === 502 || response.status === 504) {
        throw new AdapterError('OVERLOADED');
      }
      throw new AdapterError('BAD_RESPONSE');
    }

    let payload: ChatCompletionResponse;
    try {
      payload = (await response.json()) as ChatCompletionResponse;
    } catch {
      throw new AdapterError('BAD_RESPONSE');
    }

    const choice = payload.choices?.[0];
    if (choice?.finish_reason === 'content_filter') {
      throw new AdapterError('CONTENT_BLOCKED');
    }
    const content = choice?.message?.content?.trim();
    if (!content) {
      throw new AdapterError('BAD_RESPONSE');
    }

    return parseJsonFence(content);
  }
}
