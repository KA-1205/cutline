import {
  countChars,
  DESCRIPTION_MAX,
  DESCRIPTION_MIN,
  HASHTAG_CHAR_MAX,
  HASHTAG_MAX,
  HASHTAG_MIN,
  HASHTAG_MIN_AFTER_RETRY,
  truncateChars,
} from './limits';
import { DetectedTypeSchema, VideoAnalysisSchema, type KeyMoment, type VideoAnalysis } from './schemas';

// Pure validators and normalisers with zero I/O (DC-05, FR-GEN-04..09, FR-VID-07).

const TIME_RE = /^(\d+):([0-5]\d)$/;
const PLACEHOLDER_RE = /\[[^\]\r\n]+\]|\bTBD\b|\blink\s+here\b/i;
const URL_RE = /https?:\/\/\S+|www\.\S+/i;
const HASHTAG_KEEP_RE = /[^\p{L}\p{N}_]+/gu;

export interface TitleEnforcementResult {
  titles: string[];
  droppedOverCap: number;
  droppedDuplicates: number;
  needsRetry: boolean;
}

/**
 * Drop titles over `cap` code points and duplicates (ignoring case) of voice titles
 * or earlier generated titles (FR-GEN-04, D-5).
 */
export function enforceTitles(
  rawTitles: readonly string[],
  cap: number,
  voiceTitles: readonly string[] | null,
): TitleEnforcementResult {
  const voiceSet = new Set((voiceTitles ?? []).map((t) => t.trim().toLowerCase()));
  const seen = new Set<string>();
  const kept: string[] = [];
  let droppedOverCap = 0;
  let droppedDuplicates = 0;

  for (const item of rawTitles) {
    const trimmed = item.trim();
    if (!trimmed) continue;

    if (countChars(trimmed) > cap) {
      droppedOverCap += 1;
      continue;
    }

    const key = trimmed.toLowerCase();
    if (voiceSet.has(key) || seen.has(key)) {
      droppedDuplicates += 1;
      continue;
    }

    seen.add(key);
    kept.push(trimmed);
    if (kept.length >= 5) break;
  }

  return {
    titles: kept,
    droppedOverCap,
    droppedDuplicates,
    needsRetry: kept.length < 5,
  };
}

/** Parse `m:ss` (0:00 to 1:00) into seconds, or null if invalid/out of range. */
export function parseTimeToSeconds(raw: string): number | null {
  const match = raw.trim().match(TIME_RE);
  if (!match) return null;
  const minutes = Number(match[1]);
  const seconds = Number(match[2]);
  if (!Number.isInteger(minutes) || !Number.isInteger(seconds)) return null;
  const total = minutes * 60 + seconds;
  if (total < 0 || total > 60) return null;
  return total;
}

export function formatSeconds(totalSeconds: number): string {
  const clamped = Math.max(0, Math.min(60, Math.round(totalSeconds)));
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Chapters are eligible only when there are at least 3 key moments,
 * the first starts at 0:00, and each subsequent moment is >= 10 s after the previous (FR-GEN-05).
 */
export function chaptersEligible(moments: readonly KeyMoment[]): boolean {
  if (moments.length < 3) return false;
  const times: number[] = [];
  for (const moment of moments) {
    const sec = parseTimeToSeconds(moment.time);
    if (sec === null) return false;
    times.push(sec);
  }
  if (times[0] !== 0) return false;
  for (let i = 1; i < times.length; i += 1) {
    const prev = times[i - 1];
    const curr = times[i];
    if (prev === undefined || curr === undefined || curr - prev < 10) {
      return false;
    }
  }
  return true;
}

export function formatChapters(moments: readonly KeyMoment[]): string {
  return moments.map((m) => `${m.time} ${m.note.trim()}`).join('\n');
}

export type DescriptionIssue = 'length' | 'placeholder' | 'url';

export interface DescriptionValidationResult {
  ok: boolean;
  length: number;
  lengthIssue: boolean;
  hasPlaceholder: boolean;
  hasUrl: boolean;
  issues: DescriptionIssue[];
}

/**
 * Validate description length (600..1200 code points), placeholders, and URLs (FR-GEN-05, FR-GEN-06).
 */
export function validateDescription(text: string): DescriptionValidationResult {
  const length = countChars(text);
  const lengthIssue = length < DESCRIPTION_MIN || length > DESCRIPTION_MAX;
  const hasPlaceholder = PLACEHOLDER_RE.test(text);
  const hasUrl = URL_RE.test(text);
  const issues: DescriptionIssue[] = [];
  if (lengthIssue) issues.push('length');
  if (hasPlaceholder) issues.push('placeholder');
  if (hasUrl) issues.push('url');
  return {
    ok: issues.length === 0,
    length,
    lengthIssue,
    hasPlaceholder,
    hasUrl,
    issues,
  };
}

/**
 * Remove offending lines containing placeholders or URLs after retry (FR-GEN-06).
 */
export function cleanDescriptionLines(text: string): string {
  const lines = text.replaceAll('\r\n', '\n').split('\n');
  const kept = lines.filter((line) => !PLACEHOLDER_RE.test(line) && !URL_RE.test(line));
  return kept
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Normalise hashtags: strip spaces/punctuation keeping Unicode letters, digits and `_`,
 * prepend `#`, cap at 30 code points, deduplicate ignoring case (FR-GEN-07).
 */
export function normalizeHashtags(raw: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of raw) {
    const cleaned = item.replaceAll(HASHTAG_KEEP_RE, '');
    if (!cleaned) continue;
    const tag = `#${cleaned}`;
    if (countChars(tag) > HASHTAG_CHAR_MAX) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(tag);
    if (result.length >= HASHTAG_MAX) break;
  }

  return result;
}

export interface HashtagValidationResult {
  hashtags: string[];
  needsRetry: boolean;
  acceptableAfterRetry: boolean;
}

export function validateHashtags(raw: readonly string[]): HashtagValidationResult {
  const hashtags = normalizeHashtags(raw);
  return {
    hashtags,
    needsRetry: hashtags.length < HASHTAG_MIN,
    acceptableAfterRetry: hashtags.length >= HASHTAG_MIN_AFTER_RETRY,
  };
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string').map((s) => s.trim()).filter(Boolean);
}

/**
 * Normalise and validate raw analyzer output against VideoAnalysisSchema (FR-VID-07).
 * Truncates over-long strings, sorts & deduplicates key moments by time (0:00..1:00), max 6.
 */
export function normalizeVideoAnalysis(raw: unknown): VideoAnalysis | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;

  const summary = truncateChars(asString(record.summary), 400);
  if (!summary) return null;

  const detectedRaw = asString(record.contentType).toLowerCase();
  const parsedType = DetectedTypeSchema.safeParse(detectedRaw);
  const contentType = parsedType.success ? parsedType.data : 'other';

  const mood = truncateChars(asString(record.mood), 80);
  const genre = truncateChars(asString(record.genre), 80);
  const audioNotes = truncateChars(asString(record.audioNotes), 200);

  const onScreenText = asStringArray(record.onScreenText)
    .map((item) => truncateChars(item, 100))
    .slice(0, 10);

  const momentsBySecond = new Map<number, KeyMoment>();
  if (Array.isArray(record.keyMoments)) {
    for (const entry of record.keyMoments) {
      if (!entry || typeof entry !== 'object') continue;
      const obj = entry as Record<string, unknown>;
      const sec = parseTimeToSeconds(asString(obj.time));
      const note = truncateChars(asString(obj.note), 100);
      if (sec === null || !note) continue;
      if (!momentsBySecond.has(sec)) {
        momentsBySecond.set(sec, { time: formatSeconds(sec), note });
      }
    }
  }

  const keyMoments = Array.from(momentsBySecond.entries())
    .sort((a, b) => a[0] - b[0])
    .slice(0, 6)
    .map(([, moment]) => moment);

  const candidate: VideoAnalysis = {
    summary,
    contentType,
    mood,
    genre,
    keyMoments,
    onScreenText,
    audioNotes,
  };

  const result = VideoAnalysisSchema.safeParse(candidate);
  return result.success ? result.data : null;
}

/**
 * Extract candidate quoted hook/lyric lines from brief and analysis.onScreenText (FR-GEN-08).
 * Limits to at most 2 lines, each under 12 words.
 */
export function extractAllowedLyricLines(
  brief: string,
  analysis: VideoAnalysis | null,
): string[] {
  const candidates: string[] = [];
  const quoteRe = /["“]([^"”\r\n]+)["”]/g;
  let match: RegExpExecArray | null = quoteRe.exec(brief);
  while (match) {
    const line = match[1]?.trim();
    if (line) candidates.push(line);
    match = quoteRe.exec(brief);
  }

  if (analysis) {
    for (const item of analysis.onScreenText) {
      const trimmed = item.trim();
      if (trimmed) candidates.push(trimmed);
    }
  }

  const seen = new Set<string>();
  const kept: string[] = [];
  for (const line of candidates) {
    const words = line.split(/\s+/).filter(Boolean);
    if (words.length === 0 || words.length >= 12) continue;
    const key = line.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push(line);
    if (kept.length >= 2) break;
  }
  return kept;
}
