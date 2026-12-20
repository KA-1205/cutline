import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLIENT_MESSAGES } from '@/lib/errors';
import { AdapterError, type ModelAdapter } from '@/lib/models/types';

const mockGetAdapterForRole = vi.fn();

vi.mock('@/lib/models/registry', () => ({
  getAdapterForRole: (...args: unknown[]) => mockGetAdapterForRole(...args),
}));

import { GET as getCapabilities } from '@/app/api/capabilities/route';
import { GET as getHealth } from '@/app/api/health/route';
import { GET as getChannel } from '@/app/api/channel/route';
import { POST as postAnalyze } from '@/app/api/analyze/route';
import { POST as postGenerate } from '@/app/api/generate/route';
import { POST as postMessage } from '@/app/api/post/route';

const VALID_DESCRIPTION = 'A'.repeat(700);
const VALID_HASHTAGS = ['#one', '#two', '#three', '#four', '#five', '#six', '#seven', '#eight'];
const VALID_TITLES = [
  'Title One',
  'Title Two',
  'Title Three',
  'Title Four',
  'Title Five',
];

function jsonReq(url: string, body: unknown): Request {
  return new Request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('API route tests (SRS 4.2, AT-12, AT-22, SEC-01..08)', () => {
  const originalFetch = globalThis.fetch;
  const originalEnv = { ...process.env };

  beforeEach(() => {
    mockGetAdapterForRole.mockReset();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    process.env = originalEnv;
    vi.useRealTimers();
  });

  it('returns GEN_NO_INPUT when brief is empty and analysis is null', async () => {
    const res = await postGenerate(
      jsonReq('http://localhost/api/generate', {
        contentType: 'auto',
        brief: '   ',
        voice: null,
        analysis: null,
        section: 'all',
      }),
    );
    expect(res.status).toBe(400);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const json = (await res.json()) as { error: { code: string; message: string } };
    expect(json.error.code).toBe('GEN_NO_INPUT');
  });

  it('returns BAD_RESPONSE after exactly one retry when adapter returns malformed JSON twice', async () => {
    const writeCopy = vi.fn().mockRejectedValue(new AdapterError('BAD_RESPONSE'));
    const adapter: ModelAdapter = {
      capabilities: { video: true, youtubeUrl: true, videoUpload: true, jsonSchema: true },
      writeCopy,
    };
    mockGetAdapterForRole.mockReturnValue(adapter);

    const res = await postGenerate(
      jsonReq('http://localhost/api/generate', {
        contentType: 'song',
        brief: 'Synthwave lighthouse track',
        voice: null,
        analysis: null,
        section: 'all',
      }),
    );
    expect(res.status).toBe(502);
    expect(writeCopy).toHaveBeenCalledTimes(2);
    const json = (await res.json()) as { error: { code: string } };
    expect(json.error.code).toBe('BAD_RESPONSE');
  });

  it('retries once after RATE_LIMITED and succeeds (AT-22)', async () => {
    vi.useFakeTimers();
    const writeCopy = vi
      .fn()
      .mockRejectedValueOnce(new AdapterError('RATE_LIMITED'))
      .mockResolvedValueOnce({
        titles: VALID_TITLES,
        description: VALID_DESCRIPTION,
        hashtags: VALID_HASHTAGS,
      });

    mockGetAdapterForRole.mockReturnValue({
      capabilities: { video: true, youtubeUrl: true, videoUpload: true, jsonSchema: true },
      writeCopy,
    });

    const promise = postGenerate(
      jsonReq('http://localhost/api/generate', {
        contentType: 'song',
        brief: 'Coastal synthwave',
        voice: null,
        analysis: null,
        section: 'all',
      }),
    );

    await vi.advanceTimersByTimeAsync(3100);
    const res = await promise;
    expect(res.status).toBe(200);
    expect(writeCopy).toHaveBeenCalledTimes(2);
    const json = (await res.json()) as { kit: { titles: string[]; description: string; hashtags: string[] } };
    expect(json.kit.titles).toHaveLength(5);
  });

  it('regenerates only hashtags when section is hashtags (AT-12)', async () => {
    const writeCopy = vi.fn().mockResolvedValueOnce({ hashtags: VALID_HASHTAGS });
    mockGetAdapterForRole.mockReturnValue({
      capabilities: { video: true, youtubeUrl: true, videoUpload: true, jsonSchema: true },
      writeCopy,
    });

    const res = await postGenerate(
      jsonReq('http://localhost/api/generate', {
        contentType: 'song',
        brief: 'Coastal synthwave',
        voice: null,
        analysis: null,
        section: 'hashtags',
      }),
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as { kit: Record<string, unknown> };
    expect(Object.keys(json.kit)).toEqual(['hashtags']);
  });

  it('rejects /api/post over 2000 chars for Discord without sending anything', async () => {
    const mockFetch = vi.fn();
    globalThis.fetch = mockFetch as typeof fetch;
    process.env.DISCORD_WEBHOOK_URL = 'https://discord.com/api/webhooks/123/tokenABC';

    const link = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    const text = `${'x'.repeat(2001)}\n${link}`;
    const res = await postMessage(
      jsonReq('http://localhost/api/post', {
        destinations: ['discord'],
        text,
        videoLink: link,
      }),
    );
    expect(res.status).toBe(400);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('isolates destination failures when posting to both Discord and Telegram (REL-03)', async () => {
    process.env.DISCORD_WEBHOOK_URL = 'https://discord.com/api/webhooks/123/tokenABC';
    process.env.TELEGRAM_BOT_TOKEN = '12345:SECRET_TOKEN';
    process.env.TELEGRAM_CHAT_ID = '-100123';

    const mockFetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes('discord.com')) {
        return Promise.resolve(new Response('fail', { status: 500 }));
      }
      return Promise.resolve(
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    });
    globalThis.fetch = mockFetch as typeof fetch;

    const link = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    const res = await postMessage(
      jsonReq('http://localhost/api/post', {
        destinations: ['discord', 'telegram'],
        text: `Title\n\nDesc\n\n#tag\n\n${link}`,
        videoLink: link,
      }),
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      results: { discord?: { ok: boolean; code?: string }; telegram?: { ok: boolean } };
    };
    expect(json.results.discord?.ok).toBe(false);
    expect(json.results.discord?.code).toBe('POST_FAILED');
    expect(json.results.telegram?.ok).toBe(true);

    // Ensure secret token is never present in response body
    expect(JSON.stringify(json)).not.toContain('SECRET_TOKEN');
    expect(JSON.stringify(json)).not.toContain('tokenABC');
  });

  it('rejects upload fileUri without Gemini Files API prefix (SEC-07)', async () => {
    mockGetAdapterForRole.mockReturnValue({
      capabilities: { video: true, youtubeUrl: true, videoUpload: true, jsonSchema: true },
      analyzeVideo: vi.fn(),
      writeCopy: vi.fn(),
    });

    const res = await postAnalyze(
      jsonReq('http://localhost/api/analyze', {
        source: {
          kind: 'upload',
          fileUri: 'https://evil.com/file.mp4',
          fileName: 'files/123',
          mimeType: 'video/mp4',
        },
      }),
    );
    expect(res.status).toBe(400);
  });

  it('normalises YouTube URL and always adds first-60-seconds notice (FR-VID-06)', async () => {
    const analyzeVideo = vi.fn().mockResolvedValue({
      summary: 'A coastal dusk synthwave track.',
      contentType: 'song',
      mood: 'nostalgic',
      genre: 'synthwave',
      keyMoments: [{ time: '0:00', note: 'Intro' }],
      onScreenText: [],
      audioNotes: 'Warm synths',
    });
    mockGetAdapterForRole.mockReturnValue({
      capabilities: { video: true, youtubeUrl: true, videoUpload: true, jsonSchema: true },
      analyzeVideo,
      writeCopy: vi.fn(),
    });

    const res = await postAnalyze(
      jsonReq('http://localhost/api/analyze', {
        source: {
          kind: 'youtube',
          url: 'https://youtu.be/dQw4w9WgXcQ?t=10',
        },
      }),
    );
    expect(res.status).toBe(200);
    expect(analyzeVideo).toHaveBeenCalledWith(
      { kind: 'youtube', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
      expect.anything(),
    );
    const json = (await res.json()) as { notices: string[] };
    expect(json.notices).toContain(CLIENT_MESSAGES.analysedFirst60);
  });

  it('marks voiceUsable false when fewer than 3 titles are found (FR-CHN-05)', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        `<feed><title>Tiny Channel</title><entry><title>One</title></entry><entry><title>Two</title></entry></feed>`,
        { status: 200 },
      ),
    ) as typeof fetch;

    const res = await getChannel(
      new Request('http://localhost/api/channel?q=UC1234567890123456789012'),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const json = (await res.json()) as { voiceUsable: boolean; warning?: string };
    expect(json.voiceUsable).toBe(false);
    expect(json.warning).toContain('Only 2 recent titles found');
  });

  it('returns capabilities and health with no-store and no secrets (SEC-01, SEC-08)', async () => {
    process.env.GEMINI_API_KEY = 'TOP_SECRET_GEMINI_VALUE';
    const capRes = await getCapabilities();
    expect(capRes.headers.get('Cache-Control')).toBe('no-store');
    const capBody = await capRes.text();
    expect(capBody).not.toContain('TOP_SECRET_GEMINI_VALUE');

    const healthRes = await getHealth();
    expect(healthRes.headers.get('Cache-Control')).toBe('no-store');
    const healthBody = await healthRes.text();
    expect(healthBody).not.toContain('TOP_SECRET_GEMINI_VALUE');
  });

  it('returns COPY_INVALID when fewer than 3 titles survive after retry (FR-GEN-04)', async () => {
    const writeCopy = vi.fn().mockResolvedValue({
      titles: ['x'.repeat(90), 'y'.repeat(90)],
      description: VALID_DESCRIPTION,
      hashtags: VALID_HASHTAGS,
    });
    mockGetAdapterForRole.mockReturnValue({
      capabilities: { video: true, youtubeUrl: true, videoUpload: true, jsonSchema: true },
      writeCopy,
    });

    const res = await postGenerate(
      jsonReq('http://localhost/api/generate', {
        contentType: 'song',
        brief: 'Synthwave lighthouse track',
        voice: null,
        analysis: null,
        section: 'all',
      }),
    );
    expect(res.status).toBe(502);
    expect(writeCopy).toHaveBeenCalledTimes(2);
    const json = (await res.json()) as { error: { code: string } };
    expect(json.error.code).toBe('COPY_INVALID');
  });

  it('returns HTTP 400 POST_NOT_CONFIGURED when only requested destination is unconfigured', async () => {
    delete process.env.DISCORD_WEBHOOK_URL;
    const link = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    const res = await postMessage(
      jsonReq('http://localhost/api/post', {
        destinations: ['discord'],
        text: `Title\n\nDesc\n\n#tag\n\n${link}`,
        videoLink: link,
      }),
    );
    expect(res.status).toBe(400);
    const json = (await res.json()) as { error: { code: string; message: string } };
    expect(json.error.code).toBe('POST_NOT_CONFIGURED');
    expect(json.error.message).toBe('Discord is not set up.');
  });
});
