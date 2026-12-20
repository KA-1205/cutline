import { SAMPLE_BRIEFS } from './config';
import type { ContentType } from './schemas';

// Pure landing-page studio presets constrained to the four SRS content types (no I/O).

export type PresetId = 'synthwave' | 'short-film' | 'lyric-video' | 'amv-cut';

export interface StudioPreset {
  id: PresetId;
  label: string;
  contentType: ContentType;
  brief: string;
  durationLabel: string;
  channelName: string;
  channelHandle: string;
  prefillChannelHandle?: string;
  videoLink?: string;
  voicePattern: string;
  voiceTitles: readonly string[];
  genericTitle: string;
  titles: readonly string[];
  description: string;
  hashtags: readonly string[];
}

export const STUDIO_PRESETS: readonly StudioPreset[] = [
  {
    id: 'synthwave',
    label: 'Song',
    contentType: 'song',
    brief: SAMPLE_BRIEFS.song,
    durationLabel: '0:54',
    channelName: 'Harbor Tape',
    channelHandle: '@harbortape',
    voicePattern: 'Calm coastal phrasing with short separators and warm genre tags.',
    voiceTitles: [
      'Salt Air Radio | Late Analog Session',
      'Low Tide Echoes (Original Synthwave)',
      'Dusk at Pier Four // Tape Loop',
    ],
    genericTitle: 'Relaxing Synthwave Music Track About a Lighthouse at Dusk',
    titles: [
      'Coastal Dusk | Slow Synthwave Original',
      'Last Light at the Lighthouse (Analog Synth)',
      'Warm Synths for Late Evening Coastal Drives',
      'The Keeper & The Tide // One-Take Synthwave Session',
      'When the Lighthouse Lamp Turns On at Dusk — Original Slow Synthwave Track',
    ],
    description:
      'A slow synthwave original written for the quiet hour when the harbor lamps switch on and the water goes dark. Recorded with warm analog polysynths, soft close-mic vocals, and a subtle tape hiss to keep the room intimate from the very first chord.\n\nFilmed as a single unbroken take across a small coastal town at dusk so the pacing follows the swell of the bassline instead of chasing quick cuts.\n\nListen best on open headphones after sunset. Drop a timestamp in the comments if a particular chord shift caught you off guard.\n\nChapters:\n0:00 Harbor pad intro\n0:18 First vocal verse\n0:38 Analog bass lift\n0:54 Fade to tide',
    hashtags: [
      '#synthwave',
      '#analogmusic',
      '#coastaldusk',
      '#retrowave',
      '#chillwave',
      '#originalsong',
      '#indieelectronic',
      '#tapeloop',
      '#latelisten',
    ],
  },
  {
    id: 'short-film',
    label: 'Short film',
    contentType: 'film',
    brief: SAMPLE_BRIEFS.film,
    durationLabel: '0:48',
    channelName: 'Still Frame Club',
    channelHandle: '@stillframeclub',
    voicePattern: 'Story-first phrasing with quiet intrigue and runtime in parentheses.',
    voiceTitles: [
      'The Paper Bakery (4 Min Short Film)',
      'Before the Last Ferry | Animated Short',
      'Rain on the Greenhouse Roof — Original Short',
    ],
    genericTitle: 'Emotional Four Minute Animated Short Film About Repairing Old Clocks',
    titles: [
      'The Clock That Ran Backwards (Short Film)',
      'She Fixed Every Clock Until One Rewound',
      'Hand-Painted Time | 4-Minute Original Short',
      'Quiet Workshop Hours — A Short Film About Memory & Gears',
      'What Happens When a Clockmaker Finds a Pocket Watch Running in Reverse (Short)',
    ],
    description:
      'Inside a quiet corner workshop, a young apprentice repairs heirloom clocks brought in by neighbors. One rainy afternoon she opens a brass case whose hands refuse to move forward, turning the room back one careful tick at a time.\n\nMade as a four-minute hand-painted short built around soft ambient foley, ticking springs, and unhurried camera holds. Every background card was painted by hand to let the small mechanical gestures carry the emotion without rushing dialogue.\n\nWatch with sound on for the clockwork ambience, and let us know which frame stayed with you longest.\n\nCredits:\nDirection & background paint: Studio desk\nSound & foley: Brass room recordings',
    hashtags: [
      '#shortfilm',
      '#handpainted',
      '#storytelling',
      '#indieanimation',
      '#clockmaker',
      '#nostalgic',
      '#originalshort',
      '#animatedshort',
      '#filmmaking',
    ],
  },
  {
    id: 'lyric-video',
    label: 'Lyric video',
    contentType: 'lyric',
    brief:
      'A short lyric clip for Solitaire by Alan Walker with Khalid and ERA. Moody late-night electronic drop, bold lyric pacing, built for YouTube Shorts.',
    durationLabel: '0:42',
    channelName: 'Alan Walker',
    channelHandle: '@alanwalkermusic',
    prefillChannelHandle: '@alanwalkermusic',
    videoLink: 'https://www.youtube.com/shorts/5KujzI_2h5c',
    voicePattern: 'Artist line with dash, all-caps title, and official label in parentheses.',
    voiceTitles: [
      'Alan Walker, Khalid & ERA - SOLITAIRE (Official Music Video)',
      'Alan Walker - Darkside (feat. Au/Ra and Tomine Harket)',
      'Alan Walker - Faded (Live Performance)',
    ],
    genericTitle: 'New Electronic Song Lyric Video Short by Alan Walker and Khalid',
    titles: [
      'Alan Walker - SOLITAIRE (Lyric Short)',
      'SOLITAIRE (with Khalid & ERA) | Lyric Video',
      'Alan Walker x Khalid - SOLITAIRE | Late-Night Drop',
      'SOLITAIRE - Official Lyric Clip | Alan Walker & Khalid',
      'Alan Walker, Khalid & ERA - SOLITAIRE (Short Lyric Video Edit for Late Nights)',
    ],
    description:
      'SOLITAIRE brings Alan Walker, Khalid and ERA together for a moody late-night electronic cut built around atmospheric synths and a clean vocal drop.\n\nThis YouTube Short pairs the emotional heart of the release with bold, beat-synced lyric pacing designed for vertical viewing. Each line lands right on the pulse of the instrumental so the drop hits quickly without extra intro clutter.\n\nBest heard on headphones after dark when you want wide melodic pads and a quiet, late-evening mood. Share which moment hit hardest in the comments and check the channel for more releases and visual edits from the same world.\n\nRelease details:\nArtists: Alan Walker, Khalid and ERA\nFormat: Lyric video Short\nMood: Moody, atmospheric, late-night\nGenre: Electronic pop',
    hashtags: [
      '#alanwalker',
      '#solitaire',
      '#lyricvideo',
      '#khalid',
      '#era',
      '#electronicmusic',
      '#youtubeshorts',
      '#edm',
      '#newmusic',
    ],
  },
  {
    id: 'amv-cut',
    label: 'AMV',
    contentType: 'amv',
    brief: SAMPLE_BRIEFS.amv,
    durationLabel: '0:36',
    channelName: 'Frame Cutters',
    channelHandle: '@framecutters',
    voicePattern: 'All-caps action tag or tight beat-sync subtitle under 55 characters.',
    voiceTitles: [
      'STEEL & STATIC | Drum and Bass Edit',
      'REDLINE — Beat-Synced Sword AMV',
      'No Mercy (DnB Fast Cut Edit)',
    ],
    genericTitle: 'Epic Fast Sword Fight Action AMV With Heavy Drum and Bass Music',
    titles: [
      'CRIMSON BLADE | Drum & Bass AMV',
      'Sharp Steel, Heavy Breaks — Fast Cut Edit',
      'Red & Black Beat-Sync Sword Fight AMV',
      '174 BPM Clash // High-Contrast Drum & Bass Edit',
      'Every Frame Matched to the Snare — Fast Sword Fight Drum & Bass AMV Cut',
    ],
    description:
      'Built around tight 174 BPM drum and bass breaks with every clash, parry, and camera whip snapped directly to the transient grid. The entire piece stays locked inside a stark red and black grade so each spark reads cleanly at full speed.\n\nNo filler transitions or slow-mo pads between choruses: the opening bar drops straight into steel, cools briefly during the mid-track filter sweep, and doubles the cut pace across the final sixteen bars.\n\nBest watched at 60 fps on a larger screen. Let us know which beat drop landed hardest so we can push the next edit even tighter.\n\nEdit notes:\nPacing: Fast beat-synced cuts\nGrade: Red and black contrast\nAudio: Heavy drum and bass',
    hashtags: [
      '#amv',
      '#drumandbass',
      '#swordfight',
      '#beatsync',
      '#fastedit',
      '#amvedit',
      '#dnbmusic',
      '#actionedit',
      '#redandblack',
    ],
  },
];

export function getPresetById(raw: string | string[] | null | undefined): StudioPreset | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return STUDIO_PRESETS.find((preset) => preset.id === trimmed) ?? null;
}

export const DEFAULT_PRESET: StudioPreset =
  STUDIO_PRESETS.find((preset) => preset.id === 'lyric-video') ?? STUDIO_PRESETS[0]!;
