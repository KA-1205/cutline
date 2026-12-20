import { modelConfig } from '@/config/models';
import { validateConfig } from '@/lib/config';
import { jsonNoStore } from '@/lib/http';

// PERF-05, FR-CFG-05, SEC-08
export const maxDuration = 15;

export async function GET(): Promise<Response> {
  const validation = validateConfig(modelConfig, process.env);
  return jsonNoStore({
    ok: validation.ok,
    problems: validation.problems,
  });
}
