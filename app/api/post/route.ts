import { isDiscordWebhook, isTelegramConfigured } from '@/lib/config';
import { AppError, formatErrorMessage, isAbortError } from '@/lib/errors';
import { errorJsonResponse, jsonNoStore, readJsonBody, safeFetch } from '@/lib/http';
import { limitStatus } from '@/lib/limits';
import { PostRequestSchema, type Destination } from '@/lib/schemas';
import { parseVideoLink } from '@/lib/youtube';

// PERF-03, PERF-05, FR-PST-07, SI-4, SI-5, SEC-04, SEC-05, SEC-06, SEC-08, REL-03
export const maxDuration = 15;

type PostResult = { ok: true } | { ok: false; code: string; message: string };

async function sendDiscord(text: string): Promise<PostResult> {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL?.trim();
  if (!isDiscordWebhook(webhookUrl) || !webhookUrl) {
    return {
      ok: false,
      code: 'POST_NOT_CONFIGURED',
      message: formatErrorMessage('POST_NOT_CONFIGURED', 'discord'),
    };
  }

  const target = new URL(webhookUrl);
  target.searchParams.set('wait', 'true');

  try {
    const response = await safeFetch(
      target.toString(),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // SEC-05: prevent all mentions/pings.
        body: JSON.stringify({
          content: text,
          allowed_mentions: { parse: [] },
        }),
      },
      { timeoutMs: 10_000 },
    );

    if (response.ok) return { ok: true };
    return {
      ok: false,
      code: 'POST_FAILED',
      message: formatErrorMessage('POST_FAILED', 'discord'),
    };
  } catch (err) {
    if (isAbortError(err)) {
      return {
        ok: false,
        code: 'POST_TIMEOUT',
        message: formatErrorMessage('POST_TIMEOUT', 'discord'),
      };
    }
    return {
      ok: false,
      code: 'POST_FAILED',
      message: formatErrorMessage('POST_FAILED', 'discord'),
    };
  }
}

async function sendTelegram(text: string): Promise<PostResult> {
  if (!isTelegramConfigured(process.env)) {
    return {
      ok: false,
      code: 'POST_NOT_CONFIGURED',
      message: formatErrorMessage('POST_NOT_CONFIGURED', 'telegram'),
    };
  }

  const token = process.env.TELEGRAM_BOT_TOKEN?.trim() ?? '';
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim() ?? '';
  const url = `https://api.telegram.org/bot${token}/sendMessage`;

  try {
    const response = await safeFetch(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // SI-5: no parse_mode, plain text only.
        body: JSON.stringify({
          chat_id: chatId,
          text,
        }),
      },
      { timeoutMs: 10_000 },
    );

    if (!response.ok) {
      return {
        ok: false,
        code: 'POST_FAILED',
        message: formatErrorMessage('POST_FAILED', 'telegram'),
      };
    }

    const body = (await response.json()) as { ok?: boolean };
    if (body.ok === true) return { ok: true };

    return {
      ok: false,
      code: 'POST_FAILED',
      message: formatErrorMessage('POST_FAILED', 'telegram'),
    };
  } catch (err) {
    if (isAbortError(err)) {
      return {
        ok: false,
        code: 'POST_TIMEOUT',
        message: formatErrorMessage('POST_TIMEOUT', 'telegram'),
      };
    }
    return {
      ok: false,
      code: 'POST_FAILED',
      message: formatErrorMessage('POST_FAILED', 'telegram'),
    };
  }
}

export async function POST(req: Request): Promise<Response> {
  try {
    const rawBody = await readJsonBody(req);
    const parsed = PostRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new AppError('BAD_REQUEST');
    }

    const normalizedLink = parseVideoLink(parsed.data.videoLink);
    if (!normalizedLink) {
      throw new AppError('LINK_INVALID');
    }

    const { text } = parsed.data;
    if (!text.includes(normalizedLink) && !text.includes(parsed.data.videoLink.trim())) {
      throw new AppError('BAD_REQUEST');
    }

    const uniqueDestinations: Destination[] = Array.from(new Set(parsed.data.destinations));
    const status = limitStatus(text);

    for (const dest of uniqueDestinations) {
      if (dest === 'discord' && !status.discord.ok) {
        throw new AppError('BAD_REQUEST');
      }
      if (dest === 'telegram' && !status.telegram.ok) {
        throw new AppError('BAD_REQUEST');
      }
    }

    // REL-03: send to ticked destinations in parallel; one failure never affects the other.
    const results: Partial<Record<Destination, PostResult>> = {};
    await Promise.all(
      uniqueDestinations.map(async (dest) => {
        results[dest] = dest === 'discord' ? await sendDiscord(text) : await sendTelegram(text);
      }),
    );

    // Appendix C: return 400 POST_NOT_CONFIGURED when every requested destination is unconfigured.
    const allUnconfigured = uniqueDestinations.every((dest) => {
      const r = results[dest];
      return r && !r.ok && r.code === 'POST_NOT_CONFIGURED';
    });
    if (allUnconfigured) {
      const first = uniqueDestinations[0];
      const msg = first
        ? formatErrorMessage('POST_NOT_CONFIGURED', first)
        : formatErrorMessage('BAD_REQUEST');
      throw new AppError('POST_NOT_CONFIGURED', msg, 400);
    }

    return jsonNoStore({ results });
  } catch (err) {
    return errorJsonResponse(err);
  }
}
