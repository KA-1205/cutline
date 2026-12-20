// Pure post message builder (DC-05, FR-PST-04).

export interface PostMessageParts {
  title: string;
  description: string;
  hashtags: readonly string[];
  videoLink: string;
}

/**
 * Plain text post message:
 * selected title, blank line, description, blank line, hashtags joined by single spaces, blank line, video link.
 */
export function buildPostMessage(parts: PostMessageParts): string {
  const hashtagsLine = parts.hashtags.join(' ');
  return `${parts.title}\n\n${parts.description}\n\n${hashtagsLine}\n\n${parts.videoLink}`;
}

export interface ReleaseKitMarkdownParts {
  titles: readonly string[];
  selectedTitleIndex: number;
  description: string;
  hashtags: readonly string[];
}

/**
 * Build a clean Markdown release kit ready to paste into Notion, Slack, or Trello.
 */
export function buildReleaseKitMarkdown(parts: ReleaseKitMarkdownParts): string {
  const titleLines = parts.titles.map((title, idx) => {
    const marker = idx === parts.selectedTitleIndex ? ' (selected)' : '';
    return `${idx + 1}. ${idx === parts.selectedTitleIndex ? `**${title}**` : title}${marker}`;
  });
  const sections = [
    '## Titles',
    titleLines.join('\n'),
    '## Description',
    parts.description.trim(),
    '## Hashtags',
    parts.hashtags.join(' '),
  ];
  return sections.join('\n\n');
}
