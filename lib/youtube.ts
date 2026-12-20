import { VOICE_MAX_TITLES } from './limits';

// Pure YouTube parsing helpers with zero I/O (DC-05, FR-CHN-01..03, FR-VID-03).

export type ParsedChannelInput =
  | { kind: 'handle'; handle: string }
  | { kind: 'id'; id: string };

const HANDLE_RE = /^@?[A-Za-z0-9._-]+$/;
const CHANNEL_ID_RE = /^UC[A-Za-z0-9_-]{22}$/;
const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

/**
 * Parse a YouTube channel input: @handle, bare handle, channel URL, or raw UC... id (FR-CHN-01).
 */
export function parseChannelInput(raw: string): ParsedChannelInput | null {
  const input = raw.trim();
  if (!input) return null;

  if (CHANNEL_ID_RE.test(input)) {
    return { kind: 'id', id: input };
  }

  if (/^https?:\/\//i.test(input) || /^(?:www\.|m\.)?youtube\.com\//i.test(input)) {
    const withProto = /^https?:\/\//i.test(input) ? input : `https://${input}`;
    try {
      const parsed = new URL(withProto);
      const host = parsed.hostname.toLowerCase();
      if (host !== 'youtube.com' && host !== 'www.youtube.com' && host !== 'm.youtube.com') {
        return null;
      }
      const segments = parsed.pathname.split('/').filter(Boolean);
      const first = segments[0];
      if (!first) return null;
      if (first === 'channel' && segments[1] && CHANNEL_ID_RE.test(segments[1])) {
        return { kind: 'id', id: segments[1] };
      }
      if (first.startsWith('@') && HANDLE_RE.test(first) && first.length > 1) {
        return { kind: 'handle', handle: first };
      }
      return null;
    } catch {
      return null;
    }
  }

  if (HANDLE_RE.test(input)) {
    const normalized = input.startsWith('@') ? input : `@${input}`;
    if (normalized.length <= 1) return null;
    return { kind: 'handle', handle: normalized };
  }

  return null;
}

/**
 * Strictly validate and normalise a public YouTube video link (FR-VID-03, SEC-07).
 * Accepts https:// watch/youtu.be/shorts URLs only; returns https://www.youtube.com/watch?v=ID or null.
 */
export function parseVideoLink(raw: string): string | null {
  const input = raw.trim();
  if (!input) return null;
  let parsed: URL;
  try {
    parsed = new URL(input);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:') return null;
  const host = parsed.hostname.toLowerCase();
  let videoId: string | null = null;

  if (host === 'youtu.be') {
    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments.length === 1 && segments[0]) {
      videoId = segments[0];
    }
  } else if (host === 'www.youtube.com' || host === 'youtube.com' || host === 'm.youtube.com') {
    if (parsed.pathname === '/watch') {
      videoId = parsed.searchParams.get('v');
    } else if (parsed.pathname.startsWith('/shorts/')) {
      const segments = parsed.pathname.split('/').filter(Boolean);
      if (segments.length === 2 && segments[0] === 'shorts' && segments[1]) {
        videoId = segments[1];
      }
    }
  }

  if (!videoId || !VIDEO_ID_RE.test(videoId)) return null;
  return `https://www.youtube.com/watch?v=${videoId}`;
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

/** Decode named and numeric XML/HTML entities (FR-CHN-03). */
export function decodeEntities(input: string): string {
  return input.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (full, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const code = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : full;
    }
    if (entity.startsWith('#')) {
      const code = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : full;
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? full;
  });
}

/**
 * Extract channel ID from YouTube channel HTML using the 3 fallbacks (FR-CHN-02):
 * 1) canonical link https://www.youtube.com/channel/UC...
 * 2) externalId field
 * 3) channelId field
 */
export function extractChannelId(html: string): string | null {
  const canonicalMatch = html.match(
    /<link[^>]+rel=["']canonical["'][^>]+href=["']https:\/\/www\.youtube\.com\/channel\/(UC[A-Za-z0-9_-]{22})["']/i,
  );
  if (canonicalMatch?.[1]) return canonicalMatch[1];

  const canonicalReverseMatch = html.match(
    /<link[^>]+href=["']https:\/\/www\.youtube\.com\/channel\/(UC[A-Za-z0-9_-]{22})["'][^>]+rel=["']canonical["']/i,
  );
  if (canonicalReverseMatch?.[1]) return canonicalReverseMatch[1];

  const externalIdMatch = html.match(/"externalId"\s*:\s*"(UC[A-Za-z0-9_-]{22})"/);
  if (externalIdMatch?.[1]) return externalIdMatch[1];

  const channelIdMatch = html.match(/"channelId"\s*:\s*"(UC[A-Za-z0-9_-]{22})"/);
  if (channelIdMatch?.[1]) return channelIdMatch[1];

  return null;
}

export interface ParsedFeed {
  name: string;
  titles: string[];
}

/**
 * Parse a YouTube Atom feed: channel name is first <title> before first <entry>;
 * titles are the <title> of each <entry> in order, max 12 (FR-CHN-03).
 */
export function parseFeed(xml: string): ParsedFeed | null {
  const firstEntryIndex = xml.indexOf('<entry');
  const headerPart = firstEntryIndex === -1 ? xml : xml.slice(0, firstEntryIndex);
  const nameMatch = headerPart.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const rawName = nameMatch?.[1] ?? '';
  const name = decodeEntities(rawName).trim();

  const titles: string[] = [];
  const entryRe = /<entry\b[^>]*>([\s\S]*?)<\/entry>/gi;
  let entryMatch: RegExpExecArray | null = entryRe.exec(xml);
  while (entryMatch && titles.length < VOICE_MAX_TITLES) {
    const entryXml = entryMatch[1] ?? '';
    const titleMatch = entryXml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (titleMatch?.[1] !== undefined) {
      const title = decodeEntities(titleMatch[1]).trim();
      if (title) titles.push(title);
    }
    entryMatch = entryRe.exec(xml);
  }

  if (!name && titles.length === 0) return null;
  return { name: name || 'Channel', titles };
}
