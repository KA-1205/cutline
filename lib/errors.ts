// Appendix C: exact error and message catalogue.
// SEC-01, UX-04: never expose raw provider text or secrets.

export type ErrorCode =
  | 'BAD_REQUEST'
  | 'GEN_NO_INPUT'
  | 'CHANNEL_INVALID'
  | 'CHANNEL_NOT_FOUND'
  | 'CHANNEL_NO_FEED'
  | 'CHANNEL_BLOCKED'
  | 'CHANNEL_TIMEOUT'
  | 'VIDEO_TYPE'
  | 'VIDEO_TOO_LARGE'
  | 'VIDEO_TOO_LONG'
  | 'LINK_INVALID'
  | 'VIDEO_UNAVAILABLE'
  | 'VIDEO_UNREADABLE'
  | 'ANALYSIS_INVALID'
  | 'COPY_INVALID'
  | 'RATE_LIMITED'
  | 'OVERLOADED'
  | 'TIMEOUT'
  | 'AUTH'
  | 'UNSUPPORTED'
  | 'CONTENT_BLOCKED'
  | 'BAD_RESPONSE'
  | 'POST_NOT_CONFIGURED'
  | 'POST_FAILED'
  | 'POST_TIMEOUT'
  | 'INTERNAL';

export interface ErrorSpec {
  status: number;
  message: string;
}

export const ERROR_CATALOG: Record<ErrorCode, ErrorSpec> = {
  BAD_REQUEST: {
    status: 400,
    message: 'Something was wrong with that request. Check your inputs and try again.',
  },
  GEN_NO_INPUT: {
    status: 400,
    message: 'Add a brief or a video first.',
  },
  CHANNEL_INVALID: {
    status: 400,
    message: 'That doesn’t look like a channel. Paste an @handle, a channel link or a channel ID.',
  },
  CHANNEL_NOT_FOUND: {
    status: 404,
    message: 'We couldn’t find that channel. Try the full channel link. You can still generate without a voice.',
  },
  CHANNEL_NO_FEED: {
    status: 404,
    message: 'That channel has no public videos to learn from. You can still generate without a voice.',
  },
  CHANNEL_BLOCKED: {
    status: 502,
    message: 'YouTube didn’t let us read that channel right now. Try again later, or generate without a voice.',
  },
  CHANNEL_TIMEOUT: {
    status: 504,
    message: 'YouTube took too long to answer. Try again, or generate without a voice.',
  },
  VIDEO_TYPE: {
    status: 400,
    message: 'Use an MP4 or MOV file.',
  },
  VIDEO_TOO_LARGE: {
    status: 400,
    message: 'That file is over 100 MB. Use a smaller file.',
  },
  VIDEO_TOO_LONG: {
    status: 400,
    message: 'That video is longer than 60 seconds. Trim it to 60 seconds or less.',
  },
  LINK_INVALID: {
    status: 400,
    message: 'Paste a public YouTube link, like https://youtube.com/watch?v=…',
  },
  VIDEO_UNAVAILABLE: {
    status: 422,
    message: 'We couldn’t open that video. Only public YouTube videos work.',
  },
  VIDEO_UNREADABLE: {
    status: 422,
    message: 'We couldn’t read that video. Try another file or an MP4 export.',
  },
  ANALYSIS_INVALID: {
    status: 502,
    message: 'The AI’s reading of the video was unusable. Try again.',
  },
  COPY_INVALID: {
    status: 502,
    message: 'The AI’s copy didn’t meet the rules. Try Regenerate.',
  },
  RATE_LIMITED: {
    status: 429,
    message: 'The AI is busy right now. Wait a few seconds and try again.',
  },
  OVERLOADED: {
    status: 503,
    message: 'The AI is overloaded. Try again in a minute.',
  },
  TIMEOUT: {
    status: 504,
    message: 'That took too long and was stopped. Try again.',
  },
  AUTH: {
    status: 500,
    message: 'The AI isn’t set up correctly on the server. Tell the site owner.',
  },
  UNSUPPORTED: {
    status: 400,
    message: 'The configured model can’t do that.',
  },
  CONTENT_BLOCKED: {
    status: 422,
    message: 'The AI declined to process that content. Try different wording or another video.',
  },
  BAD_RESPONSE: {
    status: 502,
    message: 'The AI returned something unreadable. Try again.',
  },
  POST_NOT_CONFIGURED: {
    status: 400,
    message: '{D} is not set up.',
  },
  POST_FAILED: {
    status: 502,
    message: '{D} didn’t accept the message. Check the server settings and try again.',
  },
  POST_TIMEOUT: {
    status: 504,
    message: '{D} took too long to answer. Try again.',
  },
  INTERNAL: {
    status: 500,
    message: 'Something went wrong on our side. Try again.',
  },
};

export const CLIENT_MESSAGES = {
  briefTooLong: 'The brief is over 1500 characters. Shorten it.',
  uploadFailed: 'The upload failed. Check your connection and try again.',
  noLinkInPreview: 'Add the video link to the message before posting.',
  tooLongForDestination: (destinationLabel: string, overBy: number): string =>
    `Too long for ${destinationLabel} by ${overBy} characters. Shorten the message or untick ${destinationLabel}.`,
  durationUnchecked: 'Could not check the length. Only the first 60 seconds are analysed.',
  analysedFirst60: 'Analysed the first 60 seconds.',
  descriptionLengthNotice: 'The description is outside 600 to 1200 characters.',
  hashtagsShortNotice: 'Fewer than 8 hashtags were produced.',
} as const;

export function destinationLabel(destination: 'discord' | 'telegram'): string {
  return destination === 'discord' ? 'Discord' : 'Telegram';
}

export function formatErrorMessage(
  code: ErrorCode,
  destination?: 'discord' | 'telegram',
): string {
  const raw = ERROR_CATALOG[code].message;
  if (!destination) return raw;
  return raw.replaceAll('{D}', destinationLabel(destination));
}

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly status: number;

  constructor(code: ErrorCode, message?: string, status?: number) {
    const spec = ERROR_CATALOG[code];
    super(message ?? spec.message);
    this.name = 'AppError';
    this.code = code;
    this.status = status ?? spec.status;
  }
}

export function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  return new AppError('INTERNAL');
}

export function isAbortError(err: unknown): boolean {
  return err instanceof Error && (err.name === 'AbortError' || err.name === 'TimeoutError');
}
