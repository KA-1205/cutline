import { AppError } from '@/lib/errors';
import { errorJsonResponse, jsonNoStore, readJsonBody } from '@/lib/http';
import { getAdapterForRole } from '@/lib/models/registry';
import { mapAdapterError } from '@/lib/models/retry';
import { UploadSessionRequestSchema } from '@/lib/schemas';

// PERF-05, FR-VID-01, FR-VID-04, SEC-06, SEC-08
export const maxDuration = 15;

export async function POST(req: Request): Promise<Response> {
  try {
    const rawBody = await readJsonBody(req);
    const parsed = UploadSessionRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new AppError('BAD_REQUEST');
    }

    const adapter = getAdapterForRole('videoAnalyzer');
    if (!adapter.capabilities.videoUpload || !adapter.createUploadSession) {
      throw new AppError('UNSUPPORTED');
    }

    const session = await adapter.createUploadSession(parsed.data);
    return jsonNoStore(session);
  } catch (err) {
    return errorJsonResponse(mapAdapterError(err));
  }
}
