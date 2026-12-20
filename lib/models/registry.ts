import { modelConfig } from '@/config/models';
import { AppError } from '@/lib/errors';
import type { ModelConfig, ModelProfile, ModelProvider } from '@/lib/schemas';
import { GeminiAdapter } from './adapters/gemini';
import { OpenAiCompatibleAdapter } from './adapters/openai-compatible';
import type { ModelAdapter } from './types';

// FR-CFG-02, FR-CFG-03: adding a provider requires one adapter file, one line here, and a config profile.
type AdapterFactory = (
  profile: ModelProfile,
  apiKey: string,
  fetchImpl?: typeof fetch,
) => ModelAdapter;

const ADAPTER_REGISTRY: Record<ModelProvider, AdapterFactory> = {
  gemini: (profile, apiKey, fetchImpl) => new GeminiAdapter(profile, apiKey, fetchImpl),
  'openai-compatible': (profile, apiKey, fetchImpl) =>
    new OpenAiCompatibleAdapter(profile, apiKey, fetchImpl),
};

export type ModelRole = keyof ModelConfig['roles'];

export function getAdapterForRole(
  role: ModelRole,
  config: ModelConfig = modelConfig,
  env: Record<string, string | undefined> = process.env,
  fetchImpl?: typeof fetch,
): ModelAdapter {
  const profileName = config.roles[role];
  const profile = Object.prototype.hasOwnProperty.call(config.profiles, profileName)
    ? config.profiles[profileName]
    : undefined;

  if (!profile) {
    throw new AppError('AUTH');
  }

  const apiKey = env[profile.apiKeyEnv]?.trim();
  if (!apiKey) {
    throw new AppError('AUTH');
  }

  const factory = ADAPTER_REGISTRY[profile.provider];
  if (!factory) {
    throw new AppError('UNSUPPORTED');
  }

  return factory(profile, apiKey, fetchImpl);
}
