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
