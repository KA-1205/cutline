import { AppError, isAbortError } from '@/lib/errors';
import { AdapterError } from './types';

// FR-GEN-10, PERF-01, PERF-02, PERF-04:
// Retry once after 3 s on RATE_LIMITED or OVERLOADED without exceeding the hard timeout.

const TRANSIENT_RETRY_DELAY_MS = 3000;

export function mapAdapterError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  if (err instanceof AdapterError) {
    return new AppError(err.code);
  }
  if (isAbortError(err)) {
    return new AppError('TIMEOUT');
  }
  return new AppError('INTERNAL');
}

export function parseJsonFence(rawText: string): unknown {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  if (!cleaned) throw new AdapterError('BAD_RESPONSE');
  try {
    return JSON.parse(cleaned) as unknown;
  } catch {
    throw new AdapterError('BAD_RESPONSE');
  }
}

function sleepWithSignal(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new AppError('TIMEOUT'));
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new AppError('TIMEOUT'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export interface DeadlineContext {
  signal: AbortSignal;
  remainingMs: () => number;
  cleanup: () => void;
  transientRetryUsed: boolean;
}

export function createDeadline(timeoutMs: number, parentSignal?: AbortSignal): DeadlineContext {
  const controller = new AbortController();
  const startedAt = Date.now();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const onParentAbort = () => controller.abort();
  if (parentSignal) {
    if (parentSignal.aborted) {
      controller.abort();
    } else {
      parentSignal.addEventListener('abort', onParentAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    remainingMs: () => Math.max(0, timeoutMs - (Date.now() - startedAt)),
    cleanup: () => {
      clearTimeout(timer);
      if (parentSignal) {
        parentSignal.removeEventListener('abort', onParentAbort);
      }
    },
    transientRetryUsed: false,
  };
}

export async function runWithTransientRetry<T>(
  fn: (signal: AbortSignal) => Promise<T>,
  deadline: DeadlineContext,
  retryDelayMs: number = TRANSIENT_RETRY_DELAY_MS,
): Promise<T> {
  try {
    return await fn(deadline.signal);
  } catch (err) {
    const isTransient =
      err instanceof AdapterError && (err.code === 'RATE_LIMITED' || err.code === 'OVERLOADED');
    if (!isTransient || deadline.transientRetryUsed) throw err;
    if (deadline.signal.aborted || deadline.remainingMs() <= retryDelayMs) {
      throw deadline.signal.aborted ? new AdapterError('TIMEOUT') : err;
    }
    deadline.transientRetryUsed = true;
    await sleepWithSignal(retryDelayMs, deadline.signal);
    return fn(deadline.signal);
  }
}
