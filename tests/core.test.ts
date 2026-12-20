import { describe, expect, it, vi } from 'vitest';
import { computeCapabilities, isDiscordWebhook, validateConfig } from '@/lib/config';
import {
  computeTitleCap,
  countChars,
  DESCRIPTION_MAX,
  DESCRIPTION_MIN,
  formatTimecode,
  getTitleFitStatus,
  HASHTAG_MAX,
  HASHTAG_MIN,
  limitStatus,
  TITLE_DEFAULT_CAP,
} from '@/lib/limits';
import { buildPostMessage, buildReleaseKitMarkdown } from '@/lib/message';
import { getPresetById, STUDIO_PRESETS } from '@/lib/presets';
import type { ModelConfig } from '@/lib/schemas';
import {
  chaptersEligible,
  cleanDescriptionLines,
  enforceTitles,
  normalizeHashtags,
  normalizeVideoAnalysis,
  validateDescription,
} from '@/lib/validators';
import { safeFetch } from '@/lib/http';
import {
  decodeEntities,
  extractChannelId,
  parseChannelInput,
  parseFeed,
  parseVideoLink,
} from '@/lib/youtube';

describe('youtube parsing (SRS 4.2, FR-CHN-01..03, FR-VID-03)', () => {
  it('parses channel handles and URLs', () => {
    expect(parseChannelInput('@thebeat')).toEqual({ kind: 'handle', handle: '@thebeat' });
    expect(parseChannelInput('thebeat')).toEqual({ kind: 'handle', handle: '@thebeat' });
    expect(parseChannelInput('https://www.youtube.com/@thebeat/videos')).toEqual({
      kind: 'handle',
      handle: '@thebeat',
    });
    expect(parseChannelInput('https://www.youtube.com/channel/UCabcdefghijklmnopqrstuv')).toEqual({
      kind: 'id',
      id: 'UCabcdefghijklmnopqrstuv',
    });
    expect(parseChannelInput('hello world')).toBeNull();
    expect(parseChannelInput('')).toBeNull();
  });

  it('normalises YouTube video links and rejects invalid ones', () => {
    expect(parseVideoLink('https://youtu.be/dQw4w9WgXcQ?t=10')).toBe(
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    );
    expect(parseVideoLink('https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL1')).toBe(
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    );
    expect(parseVideoLink('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe(
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    );
    expect(parseVideoLink('https://vimeo.com/123')).toBeNull();
    expect(parseVideoLink('https://www.youtube.com/watch?v=short')).toBeNull();
    expect(parseVideoLink('http://youtu.be/dQw4w9WgXcQ')).toBeNull();
  });

  it('decodes named and numeric XML entities', () => {
    expect(decodeEntities('Rock &amp; Roll &#39;99')).toBe("Rock & Roll '99");
    expect(decodeEntities('&lt;tag&gt; &quot;hi&quot; &#x27;ok&#x27;')).toBe(`<tag> "hi" 'ok'`);
  });

  it('parses Atom feed title and entries in order', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Night &amp; Neon</title>
  <entry><title>First Track</title></entry>
  <entry><title>Second &#39;Track&#39;</title></entry>
</feed>`;
    expect(parseFeed(xml)).toEqual({
      name: 'Night & Neon',
      titles: ['First Track', "Second 'Track'"],
    });
  });

  it('extracts channel id from canonical link, externalId, or channelId', () => {
    const id = 'UC1234567890123456789012';
    expect(
      extractChannelId(`<link rel="canonical" href="https://www.youtube.com/channel/${id}">`),
    ).toBe(id);
    expect(extractChannelId(`{"externalId":"${id}"}`)).toBe(id);
    expect(extractChannelId(`{"channelId":"${id}"}`)).toBe(id);
    expect(extractChannelId('<html></html>')).toBeNull();
  });
});

describe('limits and message (SRS 4.2, FR-CHN-08, FR-LIM-04, FR-PST-04)', () => {
  it('computes title cap and aim', () => {
    expect(computeTitleCap(null)).toEqual({ cap: 85, aim: 60 });
    expect(computeTitleCap({ titles: ['1234567890'] })).toEqual({ cap: 30, aim: 30 });
    expect(computeTitleCap({ titles: ['x'.repeat(62)] })).toEqual({ cap: 62, aim: 62 });
    expect(computeTitleCap({ titles: ['x'.repeat(120)] })).toEqual({ cap: 85, aim: 85 });
  });

  it('counts Unicode code points', () => {
    expect(countChars('a😀b')).toBe(3);
    expect(countChars('')).toBe(0);
  });

  it('builds post message in exact plain-text template', () => {
    expect(
      buildPostMessage({
        title: 'T',
        description: 'D',
        hashtags: ['#a', '#b'],
        videoLink: 'L',
      }),
    ).toBe('T\n\nD\n\n#a #b\n\nL');
  });

  it('checks Discord and Telegram length limits', () => {
    const s2000 = limitStatus('a'.repeat(2000));
    expect(s2000.discord.ok).toBe(true);
    expect(s2000.telegram.ok).toBe(true);

    const s2001 = limitStatus('a'.repeat(2001));
    expect(s2001.discord.ok).toBe(false);
    expect(s2001.discord.overBy).toBe(1);
    expect(s2001.telegram.ok).toBe(true);
  });

  it('builds a clean Markdown release kit marking the selected title', () => {
    const md = buildReleaseKitMarkdown({
      titles: ['First Title', 'Second Title'],
      selectedTitleIndex: 1,
      description: 'Line one\n\nLine two',
      hashtags: ['#synthwave', '#analog'],
    });
    expect(md).toBe(
      [
        '## Titles',
        '1. First Title\n2. **Second Title** (selected)',
        '## Description',
        'Line one\n\nLine two',
        '## Hashtags',
        '#synthwave #analog',
      ].join('\n\n'),
    );
  });

  it('formats video duration timecodes cleanly', () => {
    expect(formatTimecode(0)).toBe('0:00');
    expect(formatTimecode(42.4)).toBe('0:42');
    expect(formatTimecode(59.6)).toBe('1:00');
    expect(formatTimecode(Number.NaN)).toBe('0:00');
  });

  it('classifies mobile title fit separately from the hard cap', () => {
    expect(getTitleFitStatus(42, 85)).toBe('fits');
    expect(getTitleFitStatus(60, 85)).toBe('fits');
    expect(getTitleFitStatus(61, 85)).toBe('may-trim');
    expect(getTitleFitStatus(85, 85)).toBe('may-trim');
    expect(getTitleFitStatus(86, 85)).toBe('over');
    expect(getTitleFitStatus(45, 40)).toBe('over');
  });

  it('validates studio preset lookup and SRS sample invariants', () => {
    expect(getPresetById('synthwave')?.contentType).toBe('song');
    expect(getPresetById('unknown-preset')).toBeNull();
    expect(getPresetById(['synthwave'])).toBeNull();
    expect(getPresetById('<script>alert(1)</script>')).toBeNull();
    expect(getPresetById(undefined)).toBeNull();

    for (const preset of STUDIO_PRESETS) {
      expect(preset.titles).toHaveLength(5);
      for (const title of preset.titles) {
        expect(countChars(title)).toBeLessThanOrEqual(TITLE_DEFAULT_CAP);
      }
      const descLen = countChars(preset.description);
      expect(descLen).toBeGreaterThanOrEqual(DESCRIPTION_MIN);
      expect(descLen).toBeLessThanOrEqual(DESCRIPTION_MAX);
      expect(preset.hashtags.length).toBeGreaterThanOrEqual(HASHTAG_MIN);
      expect(preset.hashtags.length).toBeLessThanOrEqual(HASHTAG_MAX);
    }
  });
});

describe('validators (SRS 4.2, FR-GEN-04..09, FR-VID-07)', () => {
  it('normalises and deduplicates hashtags', () => {
    expect(
      normalizeHashtags(['summer vibes', '#Summer', '#summer', '#Night_Drive!', '']),
    ).toEqual(['#summervibes', '#Summer', '#Night_Drive']);
  });

  it('enforces title cap and voice title uniqueness', () => {
    const result = enforceTitles(
      ['Night Drive', 'A brand new title', 'x'.repeat(41)],
      40,
      ['Summer Out', 'Night Drive', 'Neon Rain'],
    );
    expect(result.titles).toEqual(['A brand new title']);
    expect(result.needsRetry).toBe(true);
    expect(result.droppedDuplicates).toBe(1);
    expect(result.droppedOverCap).toBe(1);
  });

  it('validates description length, placeholders, and URLs', () => {
    expect(validateDescription('a'.repeat(599)).lengthIssue).toBe(true);
    expect(validateDescription('a'.repeat(600)).ok).toBe(true);
    expect(validateDescription('a'.repeat(1200)).ok).toBe(true);
    expect(validateDescription('a'.repeat(1201)).lengthIssue).toBe(true);
    expect(validateDescription('Check [link here] for more').issues).toContain('placeholder');
    expect(validateDescription('Visit https://x.com now').issues).toContain('url');

    expect(cleanDescriptionLines('Intro line\nCheck [link here]\nhttps://x.com\nOutro')).toBe(
      'Intro line\nOutro',
    );
  });

  it('checks chapter eligibility', () => {
    expect(
      chaptersEligible([
        { time: '0:00', note: 'Start' },
        { time: '0:20', note: 'Verse' },
        { time: '0:45', note: 'Chorus' },
      ]),
    ).toBe(true);
    expect(
      chaptersEligible([
        { time: '0:05', note: 'Late' },
        { time: '0:30', note: 'Mid' },
        { time: '0:50', note: 'End' },
      ]),
    ).toBe(false);
    expect(
      chaptersEligible([
        { time: '0:00', note: 'Start' },
        { time: '0:05', note: 'Too soon' },
        { time: '0:30', note: 'Mid' },
      ]),
    ).toBe(false);
    expect(
      chaptersEligible([
        { time: '0:00', note: 'Start' },
        { time: '0:30', note: 'End' },
      ]),
    ).toBe(false);
  });

  it('normalises video analysis by sorting, deduplicating, and truncating', () => {
    const normalized = normalizeVideoAnalysis({
      summary: 's'.repeat(450),
      contentType: 'song',
      mood: 'calm',
      genre: 'synthwave',
      keyMoments: [
        { time: '0:40', note: 'Drop' },
        { time: '0:00', note: 'Intro' },
        { time: '0:00', note: 'Duplicate intro' },
        { time: '1:10', note: 'Out of range' },
      ],
      onScreenText: ['Hello'],
      audioNotes: 'Warm synths',
    });
    expect(normalized).not.toBeNull();
    expect(countChars(normalized?.summary ?? '')).toBe(400);
    expect(normalized?.keyMoments).toEqual([
      { time: '0:00', note: 'Intro' },
      { time: '0:40', note: 'Drop' },
    ]);
  });
});

describe('security helpers (SRS 4.2, SEC-03, SEC-04, FR-CFG-05)', () => {
  it('validates Discord webhook URLs strictly', () => {
    expect(isDiscordWebhook('https://discord.com/api/webhooks/123/abc-DEF_1')).toBe(true);
    expect(isDiscordWebhook('https://discordapp.com/api/webhooks/123/abc')).toBe(true);
    expect(isDiscordWebhook('https://evil.com/api/webhooks/123/abc')).toBe(false);
    expect(isDiscordWebhook('http://discord.com/api/webhooks/123/abc')).toBe(false);
  });

  it('blocks disallowed outbound hosts in safeFetch before calling fetch', async () => {
    const mockFetch = vi.fn();
    await expect(
      safeFetch('https://evil.com/x', {}, { fetchImpl: mockFetch }),
    ).rejects.toThrow(/disallowed host/i);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('reports plain-sentence config problems without leaking secrets', () => {
    const badConfig: ModelConfig = {
      profiles: {
        textOnly: {
          provider: 'gemini',
          model: 'gemini-2.5-flash',
          apiKeyEnv: 'MY_TEST_KEY',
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
        videoAnalyzer: 'textOnly',
        copyWriter: 'missingProfile',
      },
    };
    const res = validateConfig(badConfig, {});
    expect(res.ok).toBe(false);
    expect(res.problems.length).toBe(3);
    expect(res.problems.some((p) => p.includes('MY_TEST_KEY'))).toBe(true);
    expect(res.problems.some((p) => p.includes('video'))).toBe(true);
    expect(res.problems.some((p) => p.includes('missingProfile'))).toBe(true);

    const caps = computeCapabilities(badConfig, {});
    expect(caps).toEqual({
      video: false,
      videoUpload: false,
      youtubeLink: false,
      discord: false,
      telegram: false,
    });
  });
});
