// Pure limit constants and Unicode code-point helpers (DC-05, FR-CHN-08, FR-LIM-01..04).

export const BRIEF_MAX = 1500;
export const TITLE_DEFAULT_CAP = 85;
export const TITLE_DEFAULT_AIM = 60;
export const TITLE_MOBILE_SOFT_LIMIT = 60;
export const TITLE_MIN_CAP = 30;
export const DESCRIPTION_MIN = 600;
export const DESCRIPTION_MAX = 1200;
export const HASHTAG_MIN = 8;
export const HASHTAG_MAX = 12;
export const HASHTAG_MIN_AFTER_RETRY = 3;
export const HASHTAG_CHAR_MAX = 30;
export const VOICE_MIN_TITLES = 3;
export const VOICE_MAX_TITLES = 12;
export const VIDEO_MAX_BYTES = 104_857_600;
export const VIDEO_MAX_DURATION_SEC = 60.5;
export const REQUEST_MAX_BYTES = 100 * 1024;
export const DISCORD_MAX_CHARS = 2000;
export const TELEGRAM_MAX_CHARS = 4096;

/** Count Unicode code points (Section 1.4). */
export function countChars(text: string): number {
  return Array.from(text).length;
}

/** Truncate text to at most `max` Unicode code points. */
export function truncateChars(text: string, max: number): string {
  const points = Array.from(text);
  if (points.length <= max) return text;
  return points.slice(0, max).join('');
}

/**
 * Compute title cap and aim based on channel voice (FR-CHN-08, D-4).
 * With usable voice: cap = min(85, max(30, longestVoiceTitleLength)), aim = cap.
 * Without voice: cap = 85, aim = 60.
 */
export function computeTitleCap(
  voice: { titles: readonly string[] } | null,
): { cap: number; aim: number } {
  if (!voice || voice.titles.length === 0) {
    return { cap: TITLE_DEFAULT_CAP, aim: TITLE_DEFAULT_AIM };
  }
  let longest = 0;
  for (const title of voice.titles) {
    const len = countChars(title);
    if (len > longest) longest = len;
  }
  const cap = Math.min(TITLE_DEFAULT_CAP, Math.max(TITLE_MIN_CAP, longest));
  return { cap, aim: cap };
}

export interface DestinationLimit {
  max: number;
  ok: boolean;
  overBy: number;
}

/** Format a duration in seconds as m:ss (e.g. 42 -> "0:42"). */
export function formatTimecode(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds) : 0;
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export type TitleFitStatus = 'fits' | 'may-trim' | 'over';

/**
 * Soft mobile feed hint (~60 code points) kept separate from the hard title cap.
 * Amber ("may-trim") is informational, never an error.
 */
export function getTitleFitStatus(length: number, cap: number): TitleFitStatus {
  if (length > cap) return 'over';
  if (length > TITLE_MOBILE_SOFT_LIMIT) return 'may-trim';
  return 'fits';
}

/** Check post message length against Discord (2000) and Telegram (4096) limits (FR-LIM-04). */
export function limitStatus(text: string): {
  length: number;
  discord: DestinationLimit;
  telegram: DestinationLimit;
} {
  const length = countChars(text);
  const discordOver = Math.max(0, length - DISCORD_MAX_CHARS);
  const telegramOver = Math.max(0, length - TELEGRAM_MAX_CHARS);
  return {
    length,
    discord: {
      max: DISCORD_MAX_CHARS,
      ok: discordOver === 0,
      overBy: discordOver,
    },
    telegram: {
      max: TELEGRAM_MAX_CHARS,
      ok: telegramOver === 0,
      overBy: telegramOver,
    },
  };
}
