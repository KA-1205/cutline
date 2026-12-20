import { chaptersEligible, extractAllowedLyricLines, formatChapters } from '@/lib/validators';
import type { DetectedType } from '@/lib/schemas';
import type { WriteCopyInput } from './types';

// Appendix D, FR-VID-08, FR-GEN-03..08: prompt builders.

const TYPE_GUIDANCE: Record<DetectedType, string> = {
  song: 'Song: lead with the title and mood, and name the genre.',
  film: 'Short film: sell the premise without any spoilers.',
  lyric: 'Lyric video: include song and artist if given, and ensure at least one title contains the word "lyrics".',
  amv: 'AMV: name the anime and the song if given, and mention the edit style.',
  other: 'General release: be clear, specific, and faithful to the brief and video analysis.',
};

export function buildAnalyzerPrompt(): string {
  return [
    'You are analysing the first 60 seconds of a video for a YouTube publishing tool.',
    'Return JSON only matching the VideoAnalysis schema with these fields: summary, contentType, mood, genre, keyMoments, onScreenText, audioNotes.',
    'Rules:',
    '- Analyse only the first 60 seconds.',
    '- Detect contentType as exactly one of: song, film, lyric, amv, other.',
    '- Never identify real people from their face or voice; describe people generically.',
    '- Never quote lyrics heard in the audio; give only their gist in audioNotes.',
    '- Copy on-screen text exactly as shown in onScreenText (up to 10 items, max 100 chars each).',
    '- Write keyMoments as up to 6 entries with time formatted as m:ss between 0:00 and 1:00 and a concise note (max 100 chars).',
    '- Keep summary <= 400 chars, mood <= 80 chars, genre <= 80 chars, audioNotes <= 200 chars.',
    '- English only. Output valid JSON only.',
  ].join('\n');
}

function buildSectionInstructions(input: WriteCopyInput): string[] {
  const lines: string[] = [];

  if (input.section === 'all' || input.section === 'titles') {
    lines.push('Title rules:');
    lines.push('- Return exactly 5 distinct titles, each with a different angle.');
    lines.push(`- Hard maximum length: ${input.cap} Unicode characters. Target length: ${input.aim} characters.`);
    if (input.voice) {
      lines.push(
        '- Match the channel voice casing, punctuation, length, and use of emoji/brackets/symbols only to the extent those appear in the voice titles.',
      );
      lines.push('- Never copy any existing voice title verbatim (ignoring case).');
    } else {
      lines.push('- Plain titles only: no emoji, no brackets, and no special symbols beyond ordinary punctuation.');
    }
    lines.push('- Never include lyrics or hook lines in any title.');
  }

  if (input.section === 'all' || input.section === 'description') {
    lines.push('Description rules:');
    lines.push('- Length MUST be 600 to 1200 Unicode characters including line breaks.');
    lines.push('- Separate paragraphs with one blank line.');
    lines.push('- Paragraph 1 is the hook (at most 2 lines), followed by 2 to 3 body paragraphs.');
    if (input.analysis && chaptersEligible(input.analysis.keyMoments)) {
      lines.push('- Include this exact chapter block as its own paragraph:');
      lines.push(formatChapters(input.analysis.keyMoments));
    } else {
      lines.push('- Do NOT write any chapters or timestamps.');
    }
    lines.push('- No placeholders (no square-bracketed text, no "TBD", no "link here"), no URLs, and no invented dates, credits, numbers, links, or facts.');
  }

  if (input.section === 'all' || input.section === 'hashtags') {
    lines.push('Hashtag rules:');
    lines.push('- Return 8 to 12 unique hashtags (ignoring case).');
    lines.push('- Do NOT use underscores in any hashtag; join multi-word hashtags together cleanly as letters and digits only (e.g., #sammimeriwaar, never #sammi_meri_waar).');
    lines.push('- Put the three strongest hashtags first. When hook lines, song phrases, or on-screen lyrics are provided, prioritize clean lyrical/hook hashtags in the first 3 slots.');
    lines.push('- Each starts with #, contains only Unicode letters and digits, and is at most 30 characters.');
  }

  return lines;
}

export function buildWriterPrompt(input: WriteCopyInput): string {
  const allowedLines = extractAllowedLyricLines(input.brief, input.analysis);
  const parts: string[] = [
    'You are writing YouTube upload copy for a creator.',
    'English only. Never invent dates, credits, numbers, links, or facts.',
    `Content type guidance: ${TYPE_GUIDANCE[input.effectiveType]}`,
  ];

  if (input.brief.trim()) {
    parts.push(`Brief:\n${input.brief.trim()}`);
  }

  if (input.analysis) {
    parts.push(`Video analysis (first 60 seconds):\n${JSON.stringify(input.analysis)}`);
  }

  if (input.voice) {
    parts.push(
      [
        `Channel voice (${input.voice.name}):`,
        ...input.voice.titles.map((t) => `- ${t}`),
        'Match the style above without copying any listed title.',
      ].join('\n'),
    );
  } else {
    parts.push('Channel voice: none (write clean, direct copy).');
  }

  parts.push(...buildSectionInstructions(input));

  if (allowedLines.length > 0) {
    parts.push(
      `Lyric/hook rule: You may use ONLY these exact lines (at most 2 lines, each under 12 words) in the first paragraph of the description, and turn them into clean no-underscore hashtags prioritizing the first 3 hashtag slots. Never in titles:\n${allowedLines
        .map((line) => `- "${line}"`)
        .join('\n')}`,
    );
  } else {
    parts.push(
      'Lyric/hook rule: No quoted lyric or hook lines are allowed because none were provided in the brief or on-screen text. Never take lyrics from audio.',
    );
  }

  const outputKeys =
    input.section === 'all'
      ? '{ "titles": string[], "description": string, "hashtags": string[] }'
      : input.section === 'titles'
        ? '{ "titles": string[] }'
        : input.section === 'description'
          ? '{ "description": string }'
          : '{ "hashtags": string[] }';

  parts.push(`Return JSON only matching this shape: ${outputKeys}`);

  if (input.correctionNote) {
    parts.push(`Correction from previous attempt: ${input.correctionNote}`);
  }

  return parts.join('\n\n');
}
