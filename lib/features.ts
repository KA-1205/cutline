import { PRODUCT_NAME } from './config';

// Pure feature copy data for the landing page (no I/O, DC-05).

export interface FeatureItem {
  id: string;
  number: number;
  title: string;
  description: string;
}

export interface FeatureGroup {
  id: string;
  title: string;
  items: FeatureItem[];
}

export const FEATURES_SECTION_HEADING = `What ${PRODUCT_NAME} does`;

export const FEATURES_SECTION_INTRO = `Give ${PRODUCT_NAME} a brief, a channel, a video, or all three. It writes the release copy and checks it against YouTube's limits before you see it.`;

export const FEATURES_CTA_LABEL = 'Try it yourself';

export const FEATURE_GROUPS: FeatureGroup[] = [
  {
    id: 'write',
    title: 'Write',
    items: [
      {
        id: 'channel-voice',
        number: 1,
        title: 'Channel voice.',
        description: `Paste a channel and ${PRODUCT_NAME} reads its 12 latest titles, then matches the casing, punctuation and length.`,
      },
      {
        id: 'four-content-types',
        number: 2,
        title: 'Four content types.',
        description: `Song, short film, lyric video or AMV, or let ${PRODUCT_NAME} detect it.`,
      },
      {
        id: 'five-titles',
        number: 3,
        title: 'Five titles that fit.',
        description: "Five angles per release, each within your channel's own title length.",
      },
    ],
  },
  {
    id: 'see',
    title: 'See',
    items: [
      {
        id: 'video-analysis',
        number: 4,
        title: 'Video analysis.',
        description: `Upload a clip or paste a YouTube link. ${PRODUCT_NAME} watches the first 60 seconds and writes from what it sees.`,
      },
      {
        id: 'editable-analysis',
        number: 5,
        title: 'Editable analysis.',
        description: 'Fix anything it got wrong, then rewrite all three sections in one click.',
      },
      {
        id: 'description-with-chapters',
        number: 6,
        title: 'Description with chapters.',
        description:
          '600 to 1,200 characters with a hook, body paragraphs, and timed chapters when the video supports them.',
      },
    ],
  },
  {
    id: 'check',
    title: 'Check',
    items: [
      {
        id: 'live-limit-meters',
        number: 7,
        title: 'Live limit meters.',
        description:
          'Counts for titles, description, hashtags and message length. Amber means a title may be cut off on phones.',
      },
      {
        id: 'voice-against-generic',
        number: 8,
        title: 'Voice against generic.',
        description: 'See channel-matched titles next to plain ones.',
      },
      {
        id: 'hashtags-in-order',
        number: 9,
        title: 'Hashtags in order.',
        description:
          '8 to 12 tags with the strongest three first, because YouTube shows those above the title.',
      },
    ],
  },
  {
    id: 'ship',
    title: 'Ship',
    items: [
      {
        id: 'copy-regenerate-undo',
        number: 10,
        title: 'Copy, regenerate, undo.',
        description: 'Work on one section at a time and step back one change.',
      },
      {
        id: 'exact-preview-posting',
        number: 11,
        title: 'Exact-preview posting.',
        description: 'Review the message you will send, then post it to Discord and Telegram.',
      },
      {
        id: 'nothing-stored',
        number: 12,
        title: 'Nothing stored.',
        description: 'No accounts or database. A refresh clears everything.',
      },
    ],
  },
];
