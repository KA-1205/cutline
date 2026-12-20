import { z } from 'zod';
import {
  BRIEF_MAX,
  countChars,
  VIDEO_MAX_BYTES,
  VOICE_MAX_TITLES,
  VOICE_MIN_TITLES,
} from './limits';

// Section 3.5: shared Zod schemas and inferred TypeScript types.

export const ContentTypeSchema = z.enum(['song', 'film', 'lyric', 'amv']);
export type ContentType = z.infer<typeof ContentTypeSchema>;

export const DetectedTypeSchema = z.enum(['song', 'film', 'lyric', 'amv', 'other']);
export type DetectedType = z.infer<typeof DetectedTypeSchema>;

export const SectionSchema = z.enum(['titles', 'description', 'hashtags']);
export type Section = z.infer<typeof SectionSchema>;

export const DestinationSchema = z.enum(['discord', 'telegram']);
export type Destination = z.infer<typeof DestinationSchema>;

export const KeyMomentSchema = z.object({
  time: z.string().regex(/^(?:0:[0-5]\d|1:00)$/),
  note: z.string().refine((s) => countChars(s) <= 100, {
    message: 'Key moment note must be at most 100 characters.',
  }),
});
export type KeyMoment = z.infer<typeof KeyMomentSchema>;

export const VideoAnalysisSchema = z.object({
  summary: z.string().refine((s) => countChars(s) <= 400, {
    message: 'Summary must be at most 400 characters.',
  }),
  contentType: DetectedTypeSchema,
  mood: z.string().refine((s) => countChars(s) <= 80, {
    message: 'Mood must be at most 80 characters.',
  }),
  genre: z.string().refine((s) => countChars(s) <= 80, {
    message: 'Genre must be at most 80 characters.',
  }),
  keyMoments: z.array(KeyMomentSchema).max(6),
  onScreenText: z
    .array(
      z.string().refine((s) => countChars(s) <= 100, {
        message: 'On-screen text item must be at most 100 characters.',
      }),
    )
    .max(10),
  audioNotes: z.string().refine((s) => countChars(s) <= 200, {
    message: 'Audio notes must be at most 200 characters.',
  }),
});
export type VideoAnalysis = z.infer<typeof VideoAnalysisSchema>;

export const ChannelVoiceSchema = z.object({
  name: z.string().min(1),
  titles: z.array(z.string().min(1)).min(VOICE_MIN_TITLES).max(VOICE_MAX_TITLES),
});
export type ChannelVoice = z.infer<typeof ChannelVoiceSchema>;

export const GenerateRequestSchema = z.object({
  contentType: z.union([ContentTypeSchema, z.literal('auto')]),
  brief: z.string().refine((s) => countChars(s) <= BRIEF_MAX, {
    message: 'Brief exceeds 1500 characters.',
  }),
  voice: ChannelVoiceSchema.nullable(),
  analysis: VideoAnalysisSchema.nullable(),
  section: z.union([z.literal('all'), SectionSchema]),
});
export type GenerateRequest = z.infer<typeof GenerateRequestSchema>;

export const CopyKitSchema = z.object({
  titles: z.array(z.string()),
  description: z.string(),
  hashtags: z.array(z.string()),
});
export type CopyKit = z.infer<typeof CopyKitSchema>;

export const GenerateResponseSchema = z.object({
  kit: CopyKitSchema.partial(),
  titleCap: z.number().int().positive(),
  titleAim: z.number().int().positive(),
  notices: z.array(z.string()),
  sectionNotices: z
    .object({
      titles: z.array(z.string()).optional(),
      description: z.array(z.string()).optional(),
      hashtags: z.array(z.string()).optional(),
    })
    .optional(),
});
export type GenerateResponse = z.infer<typeof GenerateResponseSchema>;

export const UploadSessionRequestSchema = z.object({
  fileName: z.string().min(1).max(255),
  mimeType: z.enum(['video/mp4', 'video/quicktime']),
  sizeBytes: z.number().int().positive().max(VIDEO_MAX_BYTES),
});
export type UploadSessionRequest = z.infer<typeof UploadSessionRequestSchema>;

export const AnalyzeSourceSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('upload'),
    fileUri: z.string().min(1),
    fileName: z.string().min(1),
    mimeType: z.enum(['video/mp4', 'video/quicktime']),
  }),
  z.object({
    kind: z.literal('youtube'),
    url: z.string().min(1),
  }),
]);
export type AnalyzeSource = z.infer<typeof AnalyzeSourceSchema>;

export const AnalyzeRequestSchema = z.object({
  source: AnalyzeSourceSchema,
});
export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;

export const AnalyzeResponseSchema = z.object({
  analysis: VideoAnalysisSchema,
  notices: z.array(z.string()),
});
export type AnalyzeResponse = z.infer<typeof AnalyzeResponseSchema>;

export const PostRequestSchema = z.object({
  destinations: z.array(DestinationSchema).min(1),
  text: z.string().min(1),
  videoLink: z.string().min(1),
});
export type PostRequest = z.infer<typeof PostRequestSchema>;

export const CapabilitiesResponseSchema = z.object({
  video: z.boolean(),
  videoUpload: z.boolean(),
  youtubeLink: z.boolean(),
  discord: z.boolean(),
  telegram: z.boolean(),
});
export type CapabilitiesResponse = z.infer<typeof CapabilitiesResponseSchema>;

export const ChannelResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  titles: z.array(z.string()),
  voiceUsable: z.boolean(),
  warning: z.string().optional(),
});
export type ChannelResponse = z.infer<typeof ChannelResponseSchema>;

export interface ModelCapabilities {
  video: boolean;
  youtubeUrl: boolean;
  videoUpload: boolean;
  jsonSchema: boolean;
}

export type ModelProvider = 'gemini' | 'openai-compatible';

export interface ModelProfile {
  provider: ModelProvider;
  model: string;
  apiKeyEnv: string;
  baseUrl?: string;
  temperature: number;
  thinkingBudget?: number;
  capabilities: ModelCapabilities;
}

export interface ModelConfig {
  profiles: Record<string, ModelProfile>;
  roles: {
    videoAnalyzer: string;
    copyWriter: string;
  };
}

// Raw model response validation schemas (REL-02, MNT-01).
export const RawTitlesSchema = z.object({
  titles: z.array(z.string()),
});

export const RawDescriptionSchema = z.object({
  description: z.string(),
});

export const RawHashtagsSchema = z.object({
  hashtags: z.array(z.string()),
});

export const RawAllCopySchema = z.object({
  titles: z.array(z.string()),
  description: z.string(),
  hashtags: z.array(z.string()),
});
