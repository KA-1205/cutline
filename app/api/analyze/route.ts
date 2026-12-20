import { GEMINI_FILES_PREFIX } from '@/lib/config';
import { AppError, CLIENT_MESSAGES } from '@/lib/errors';
import { errorJsonResponse, jsonNoStore, readJsonBody } from '@/lib/http';
import { getAdapterForRole } from '@/lib/models/registry';
import { createDeadline, mapAdapterError, runWithTransientRetry } from '@/lib/models/retry';
import { AdapterError, type AnalyzeInput } from '@/lib/models/types';
import { AnalyzeRequestSchema } from '@/lib/schemas';
import { normalizeVideoAnalysis } from '@/lib/validators';
import { parseVideoLink } from '@/lib/youtube';

// PERF-02, PERF-04, PERF-05, FR-VID-05..09, SEC-06..08
export const maxDuration = 90;

const ANALYZE_TIMEOUT_MS = 90_000;

export async function POST(req: Request): Promise<Response> {
  const deadline = createDeadline(ANALYZE_TIMEOUT_MS, req.signal);
  let uploadedFileNameToDelete: string | null = null;
  let deleteFn: ((fileName: string) => Promise<void>) | undefined;

  try {
    const rawBody = await readJsonBody(req);
    const parsed = AnalyzeRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new AppError('BAD_REQUEST');
    }

    const adapter = getAdapterForRole('videoAnalyzer');
    if (!adapter.capabilities.video || !adapter.analyzeVideo) {
      throw new AppError('UNSUPPORTED');
    }

    let analyzeInput: AnalyzeInput;
    const notices: string[] = [];

    if (parsed.data.source.kind === 'upload') {
      if (!adapter.capabilities.videoUpload) {
        throw new AppError('UNSUPPORTED');
      }
      if (!parsed.data.source.fileUri.startsWith(GEMINI_FILES_PREFIX)) {
        throw new AppError('BAD_REQUEST');
      }
      uploadedFileNameToDelete = parsed.data.source.fileName;
      deleteFn = adapter.deleteUploadedFile?.bind(adapter);
      analyzeInput = parsed.data.source;
    } else {
      if (!adapter.capabilities.youtubeUrl) {
        throw new AppError('UNSUPPORTED');
      }
      const normalizedUrl = parseVideoLink(parsed.data.source.url);
      if (!normalizedUrl) {
        throw new AppError('LINK_INVALID');
      }
      notices.push(CLIENT_MESSAGES.analysedFirst60);
      analyzeInput = { kind: 'youtube', url: normalizedUrl };
    }

    const analyzeFn = adapter.analyzeVideo.bind(adapter);
    let normalized = null;

    // FR-VID-07: invalid analyzer output is retried once, then ANALYSIS_INVALID.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const rawOutput = await runWithTransientRetry(
        (signal) => analyzeFn(analyzeInput, { signal }),
        deadline,
      );
      normalized = normalizeVideoAnalysis(rawOutput);
      if (normalized) break;
    }

    if (!normalized) {
      throw new AdapterError('BAD_RESPONSE');
    }

    return jsonNoStore({
      analysis: normalized,
      notices,
    });
  } catch (err) {
    if (err instanceof AdapterError && err.code === 'BAD_RESPONSE') {
      return errorJsonResponse(new AppError('ANALYSIS_INVALID'));
    }
    return errorJsonResponse(mapAdapterError(err));
  } finally {
    deadline.cleanup();
    // FR-VID-05: best effort delete of uploaded Gemini file.
    if (uploadedFileNameToDelete && deleteFn) {
      try {
        await deleteFn(uploadedFileNameToDelete);
      } catch {
        // Ignored per FR-VID-05.
      }
    }
  }
}
