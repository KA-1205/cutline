import type { CapabilitiesResponse, ContentType, ModelConfig, ModelProfile } from './schemas';

// MNT-03: single definition of product name.
export const PRODUCT_NAME = 'Cutline';

// SEC-07, FR-VID-05: allowed prefix for uploaded Gemini Files API URIs.
export const GEMINI_FILES_PREFIX = 'https://generativelanguage.googleapis.com/v1beta/files/';

// Appendix E: exact sample briefs.
export const SAMPLE_BRIEFS: Record<ContentType, string> = {
  song: 'A slow synthwave track about a lighthouse keeper who talks to the moon every night. Warm analog synths, soft vocals, a one-take video of a small coastal town at dusk.',
  film: 'A four-minute anime-style short about a girl who repairs broken clocks and finds one that runs backwards. Quiet, nostalgic, hand-painted backgrounds.',
  lyric: 'An upbeat indie pop song about missing the last train home. Bright neon city, hand-drawn text that moves with the beat. Hook: “one more stop”.',
  amv: 'Fast sword fights cut to a heavy drum and bass track. Sharp beat-synced edits, red and black colour grade.',
};

export function getSampleBrief(selectedType: ContentType | 'auto'): string {
  // FR-INP-06: Auto-detect uses the song sample.
  return selectedType === 'auto' ? SAMPLE_BRIEFS.song : SAMPLE_BRIEFS[selectedType];
}

// SEC-04: DISCORD_WEBHOOK_URL must be HTTPS on discord.com or discordapp.com matching /api/webhooks/{digits}/{token}.
const DISCORD_WEBHOOK_RE = /^\/api\/webhooks\/\d+\/[A-Za-z0-9_-]+$/;

export function isDiscordWebhook(rawUrl: string | undefined): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.hostname !== 'discord.com' && parsed.hostname !== 'discordapp.com') return false;
    if (parsed.port !== '') return false;
    return DISCORD_WEBHOOK_RE.test(parsed.pathname);
  } catch {
    return false;
  }
}

export function isTelegramConfigured(env: Record<string, string | undefined>): boolean {
  return Boolean(env.TELEGRAM_BOT_TOKEN?.trim() && env.TELEGRAM_CHAT_ID?.trim());
}

export interface ConfigValidationResult {
  ok: boolean;
  problems: string[];
  analyzerValid: boolean;
  writerValid: boolean;
}

function isHttpsUrl(rawUrl: string | undefined): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function validateProfileForRole(
  roleName: string,
  profileName: string,
  config: ModelConfig,
  env: Record<string, string | undefined>,
  requirements: { needsVideo: boolean; needsJson: boolean },
): { profile: ModelProfile | null; problems: string[] } {
  const problems: string[] = [];
  const profile = Object.prototype.hasOwnProperty.call(config.profiles, profileName)
    ? config.profiles[profileName]
    : undefined;

  if (!profile) {
    problems.push(`Role ${roleName} references missing profile "${profileName}".`);
    return { profile: null, problems };
  }

  if (!env[profile.apiKeyEnv]?.trim()) {
    problems.push(
      `Environment variable ${profile.apiKeyEnv} required by profile "${profileName}" is not set.`,
    );
  }

  if (requirements.needsVideo && !profile.capabilities.video) {
    problems.push(
      `Profile "${profileName}" assigned to ${roleName} does not support video analysis.`,
    );
  }

  if (requirements.needsJson && !profile.capabilities.jsonSchema) {
    problems.push(
      `Profile "${profileName}" assigned to ${roleName} cannot return structured JSON output.`,
    );
  }

  if (profile.provider === 'openai-compatible' && !isHttpsUrl(profile.baseUrl)) {
    problems.push(
      `Profile "${profileName}" must define an HTTPS baseUrl for openai-compatible requests.`,
    );
  }

  return { profile, problems };
}

/**
 * Validate model configuration and environment variables without exposing secrets (FR-CFG-05).
 */
export function validateConfig(
  config: ModelConfig,
  env: Record<string, string | undefined>,
): ConfigValidationResult {
  const analyzer = validateProfileForRole('videoAnalyzer', config.roles.videoAnalyzer, config, env, {
    needsVideo: true,
    needsJson: true,
  });
  const writer = validateProfileForRole('copyWriter', config.roles.copyWriter, config, env, {
    needsVideo: false,
    needsJson: true,
  });

  const problems = [...analyzer.problems, ...writer.problems];
  return {
    ok: problems.length === 0,
    problems,
    analyzerValid: analyzer.problems.length === 0,
    writerValid: writer.problems.length === 0,
  };
}

/**
 * Compute boolean capabilities exposed to the browser (FR-CFG-06).
 */
export function computeCapabilities(
  config: ModelConfig,
  env: Record<string, string | undefined>,
): CapabilitiesResponse {
  const validation = validateConfig(config, env);
  const analyzer = config.profiles[config.roles.videoAnalyzer];
  const video = Boolean(validation.analyzerValid && analyzer?.capabilities.video);
  return {
    video,
    videoUpload: Boolean(video && analyzer?.capabilities.videoUpload),
    youtubeLink: Boolean(video && analyzer?.capabilities.youtubeUrl),
    discord: isDiscordWebhook(env.DISCORD_WEBHOOK_URL),
    telegram: isTelegramConfigured(env),
  };
}

/**
 * Collect hostnames of configured openai-compatible baseUrls for safeFetch allowlisting (SEC-03).
 */
export function getConfiguredOpenAiHosts(config: ModelConfig): string[] {
  const hosts: string[] = [];
  for (const profile of Object.values(config.profiles)) {
    if (profile.provider === 'openai-compatible' && profile.baseUrl) {
      try {
        const parsed = new URL(profile.baseUrl);
        if (parsed.protocol === 'https:') {
          hosts.push(parsed.hostname.toLowerCase());
        }
      } catch {
        // Invalid URL is flagged by validateConfig.
      }
    }
  }
  return hosts;
}
