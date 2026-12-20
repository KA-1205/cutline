import type {
  ChannelVoice,
  ContentType,
  DetectedType,
  ModelCapabilities,
  Section,
  VideoAnalysis,
} from '@/lib/schemas';

// FR-CFG-02, FR-CFG-04, Section 3.5: common adapter interface and error codes.

export type AdapterErrorCode =
  | 'AUTH'
  | 'RATE_LIMITED'
  | 'OVERLOADED'
  | 'TIMEOUT'
  | 'BAD_RESPONSE'
  | 'UNSUPPORTED'
  | 'CONTENT_BLOCKED'
  | 'VIDEO_UNREADABLE'
  | 'VIDEO_UNAVAILABLE';

export class AdapterError extends Error {
  public readonly code: AdapterErrorCode;

  constructor(code: AdapterErrorCode) {
    super(code);
    this.name = 'AdapterError';
    this.code = code;
  }
}

export interface WriteCopyInput {
  contentType: ContentType | 'auto';
  effectiveType: DetectedType;
  brief: string;
  analysis: VideoAnalysis | null;
  voice: ChannelVoice | null;
  cap: number;
  aim: number;
  section: 'all' | Section;
  correctionNote?: string;
}

export type AnalyzeInput =
  | {
      kind: 'upload';
      fileUri: string;
      fileName: string;
      mimeType: 'video/mp4' | 'video/quicktime';
    }
  | {
      kind: 'youtube';
      url: string;
    };

export interface UploadSession {
  uploadUrl: string;
  method: 'POST';
  headers: Record<string, string>;
}

export interface ModelAdapter {
  readonly capabilities: ModelCapabilities;
  writeCopy(input: WriteCopyInput, opts: { signal: AbortSignal }): Promise<unknown>;
  analyzeVideo?(input: AnalyzeInput, opts: { signal: AbortSignal }): Promise<unknown>;
  createUploadSession?(file: {
    fileName: string;
    mimeType: 'video/mp4' | 'video/quicktime';
    sizeBytes: number;
  }): Promise<UploadSession>;
  deleteUploadedFile?(fileName: string): Promise<void>;
}
