import { AppError, isAbortError } from '@/lib/errors';
import { errorJsonResponse, jsonNoStore, safeFetch } from '@/lib/http';
import { VOICE_MIN_TITLES } from '@/lib/limits';
import { extractChannelId, parseChannelInput, parseFeed } from '@/lib/youtube';

// PERF-03, PERF-05, FR-CHN-01..05, SEC-03, SEC-08
export const maxDuration = 15;

const CHANNEL_HEADERS: Record<string, string> = {
  'user-agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'accept-language': 'en',
  cookie: 'CONSENT=YES+1; SOCS=CAI',
};

async function resolveChannelId(handle: string): Promise<string> {
  const url = `https://www.youtube.com/${handle}`;
  let response: Response;
  try {
    response = await safeFetch(url, { headers: CHANNEL_HEADERS }, { timeoutMs: 10_000 });
  } catch (err) {
    if (isAbortError(err)) throw new AppError('CHANNEL_TIMEOUT');
    throw new AppError('CHANNEL_BLOCKED');
  }

  if (response.status === 404) throw new AppError('CHANNEL_NOT_FOUND');
  if (response.status === 403 || response.status === 429) throw new AppError('CHANNEL_BLOCKED');
  if (!response.ok) throw new AppError('CHANNEL_BLOCKED');

  const html = await response.text();
  const id = extractChannelId(html);
  if (!id) throw new AppError('CHANNEL_NOT_FOUND');
  return id;
}

export async function GET(req: Request): Promise<Response> {
  try {
    const { searchParams } = new URL(req.url);
    const rawQuery = searchParams.get('q') ?? '';
    const parsed = parseChannelInput(rawQuery);
    if (!parsed) {
      throw new AppError('CHANNEL_INVALID');
    }

    const channelId =
      parsed.kind === 'id' ? parsed.id : await resolveChannelId(parsed.handle);

    const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`;
    let feedRes: Response;
    try {
      feedRes = await safeFetch(feedUrl, { headers: CHANNEL_HEADERS }, { timeoutMs: 10_000 });
    } catch (err) {
      if (isAbortError(err)) throw new AppError('CHANNEL_TIMEOUT');
      throw new AppError('CHANNEL_BLOCKED');
    }

    if (feedRes.status === 404) throw new AppError('CHANNEL_NO_FEED');
    if (feedRes.status === 403 || feedRes.status === 429) throw new AppError('CHANNEL_BLOCKED');
    if (!feedRes.ok) throw new AppError('CHANNEL_NO_FEED');

    const xml = await feedRes.text();
    const feed = parseFeed(xml);
    if (!feed || feed.titles.length === 0) {
      throw new AppError('CHANNEL_NO_FEED');
    }

    const voiceUsable = feed.titles.length >= VOICE_MIN_TITLES;
    const responseBody = voiceUsable
      ? {
          id: channelId,
          name: feed.name,
          titles: feed.titles,
          voiceUsable: true,
        }
      : {
          id: channelId,
          name: feed.name,
          titles: feed.titles,
          voiceUsable: false,
          warning: `Only ${feed.titles.length} recent titles found, not enough to match a voice. Writing without a channel voice.`,
        };

    return jsonNoStore(responseBody);
  } catch (err) {
    return errorJsonResponse(err);
  }
}
