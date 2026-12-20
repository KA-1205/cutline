import { isDiscordWebhook } from './config';
import { AppError, toAppError } from './errors';
import { REQUEST_MAX_BYTES } from './limits';

// SEC-03: strict outbound host allowlist.
export const STATIC_ALLOWED_HOSTS: readonly string[] = [
  'www.youtube.com',
  'generativelanguage.googleapis.com',
  'discord.com',
  'api.telegram.org',
];

export interface SafeFetchOptions {
  extraHosts?: readonly string[];
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

function combineSignals(
  callerSignal: AbortSignal | null | undefined,
  timeoutSignal: AbortSignal,
): AbortSignal {
  if (!callerSignal) return timeoutSignal;
  if (typeof AbortSignal.any === 'function') {
    return AbortSignal.any([callerSignal, timeoutSignal]);
  }
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  if (callerSignal.aborted || timeoutSignal.aborted) {
    controller.abort();
    return controller.signal;
  }
  callerSignal.addEventListener('abort', onAbort, { once: true });
  timeoutSignal.addEventListener('abort', onAbort, { once: true });
  return controller.signal;
}

export function isHostAllowed(rawUrl: string, extraHosts: readonly string[] = []): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;

  const host = parsed.hostname.toLowerCase();
  if (STATIC_ALLOWED_HOSTS.includes(host)) return true;
  if (extraHosts.map((h) => h.toLowerCase()).includes(host)) return true;
  // SEC-04: allow discordapp.com solely for validated Discord webhook URLs.
  if (host === 'discordapp.com' && isDiscordWebhook(rawUrl)) return true;
  return false;
}

/**
 * Outbound HTTPS fetch restricted to the SRS host allowlist with mandatory timeout (SEC-03, REL-01).
 */
export async function safeFetch(
  url: string,
  init: RequestInit = {},
  options: SafeFetchOptions = {},
): Promise<Response> {
  if (!isHostAllowed(url, options.extraHosts)) {
    let host = 'invalid URL';
    try {
      host = new URL(url).hostname;
    } catch {
      // Keep fallback label without echoing raw input.
    }
    throw new Error(`Blocked outbound request to disallowed host: ${host}`);
  }

  const timeoutMs = options.timeoutMs ?? 10_000;
  const timeoutController = new AbortController();
  const timer = setTimeout(() => timeoutController.abort(), timeoutMs);
  const signal = combineSignals(init.signal, timeoutController.signal);
  const doFetch = options.fetchImpl ?? fetch;

  try {
    return await doFetch(url, {
      ...init,
      signal,
      cache: 'no-store',
    });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Read and parse a JSON request body rejecting payloads larger than `maxBytes` (SEC-06).
 */
export async function readJsonBody(
  req: Request,
  maxBytes: number = REQUEST_MAX_BYTES,
): Promise<unknown> {
  const contentLength = req.headers.get('content-length');
  if (contentLength) {
    const declared = Number(contentLength);
    if (Number.isFinite(declared) && declared > maxBytes) {
      throw new AppError('BAD_REQUEST');
    }
  }

  let text: string;
  try {
    const reader = req.body?.getReader();
    if (!reader) {
      const buffer = await req.arrayBuffer();
      if (buffer.byteLength > maxBytes) {
        throw new AppError('BAD_REQUEST');
      }
      text = new TextDecoder().decode(buffer);
    } else {
      const chunks: Uint8Array[] = [];
      let totalBytes = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel();
          throw new AppError('BAD_REQUEST');
        }
        chunks.push(value);
      }
      const merged = new Uint8Array(totalBytes);
      let offset = 0;
      for (const chunk of chunks) {
        merged.set(chunk, offset);
        offset += chunk.byteLength;
      }
      text = new TextDecoder().decode(merged);
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError('BAD_REQUEST');
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new AppError('BAD_REQUEST');
  }
}

/** Return JSON response with Cache-Control: no-store (SEC-08). */
export function jsonNoStore(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

/** Return standard Cutline error envelope with Cache-Control: no-store (3.1.4, SEC-08). */
export function errorJsonResponse(err: unknown): Response {
  const appErr = toAppError(err);
  return jsonNoStore(
    {
      error: {
        code: appErr.code,
        message: appErr.message,
      },
    },
    appErr.status,
  );
}
