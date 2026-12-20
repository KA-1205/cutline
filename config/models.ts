import type { ModelConfig } from '@/lib/schemas';

// FR-CFG-01: Model profiles and role assignments.
// Both roles default to the first profile ('gemini-flash').
// No model picker exists in the UI (FR-CFG-08).
export const modelConfig: ModelConfig = {
  profiles: {
    'gemini-flash': {
      provider: 'gemini',
      // Live API returns 404 for gemini-2.5-flash on new keys and directs callers to gemini-3.5-flash-lite.
      model: 'gemini-3.5-flash-lite',
      apiKeyEnv: 'GEMINI_API_KEY',
      temperature: 0.7,
      // Omit thinkingBudget because gemini-3.5-flash-lite rejects thinkingConfig.thinkingBudget=0 with HTTP 400.
      capabilities: {
        video: true,
        youtubeUrl: true,
        videoUpload: true,
        jsonSchema: true,
      },
    },
    'openai-compatible-text': {
      provider: 'openai-compatible',
      model: 'gpt-4o-mini',
      apiKeyEnv: 'OPENAI_COMPAT_API_KEY',
      baseUrl: 'https://api.openai.com/v1',
      temperature: 0.7,
      capabilities: {
        video: false,
        youtubeUrl: false,
        videoUpload: false,
        jsonSchema: true,
      },
    },
  },
  roles: {
    videoAnalyzer: 'gemini-flash',
    copyWriter: 'gemini-flash',
  },
};
