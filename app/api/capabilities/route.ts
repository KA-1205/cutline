import { modelConfig } from '@/config/models';
import { computeCapabilities } from '@/lib/config';
import { jsonNoStore } from '@/lib/http';

// PERF-05, FR-CFG-06, SEC-08
export const maxDuration = 15;

export async function GET(): Promise<Response> {
  const capabilities = computeCapabilities(modelConfig, process.env);
  return jsonNoStore(capabilities);
}
