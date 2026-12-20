import { AppError, CLIENT_MESSAGES } from '@/lib/errors';
import { errorJsonResponse, jsonNoStore, readJsonBody } from '@/lib/http';
import { computeTitleCap } from '@/lib/limits';
import { getAdapterForRole } from '@/lib/models/registry';
import { createDeadline, mapAdapterError, runWithTransientRetry } from '@/lib/models/retry';
import { AdapterError, type ModelAdapter, type WriteCopyInput } from '@/lib/models/types';
import {
  GenerateRequestSchema,
  RawAllCopySchema,
  RawDescriptionSchema,
  RawHashtagsSchema,
  RawTitlesSchema,
  type CopyKit,
  type DetectedType,
  type Section,
} from '@/lib/schemas';
import {
  cleanDescriptionLines,
  enforceTitles,
  validateDescription,
  validateHashtags,
} from '@/lib/validators';

// PERF-01, PERF-04, PERF-05, FR-GEN-01..12, SEC-06, SEC-08
export const maxDuration = 30;

const GENERATE_TIMEOUT_MS = 30_000;

async function callWriteWithSchemaRetry(
  adapter: ModelAdapter,
  input: WriteCopyInput,
  deadline: ReturnType<typeof createDeadline>,
): Promise<unknown> {
  const schema =
    input.section === 'all'
      ? RawAllCopySchema
      : input.section === 'titles'
        ? RawTitlesSchema
        : input.section === 'description'
          ? RawDescriptionSchema
          : RawHashtagsSchema;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const raw = await runWithTransientRetry(
        (signal) => adapter.writeCopy(input, { signal }),
        deadline,
      );
      const parsed = schema.safeParse(raw);
      if (parsed.success) return parsed.data;
    } catch (err) {
      if (err instanceof AdapterError && err.code === 'BAD_RESPONSE' && attempt === 0) {
        continue;
      }
      throw err;
    }
  }

  throw new AdapterError('BAD_RESPONSE');
}

export async function POST(req: Request): Promise<Response> {
  const deadline = createDeadline(GENERATE_TIMEOUT_MS, req.signal);

  try {
    const rawBody = await readJsonBody(req);
    const parsed = GenerateRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new AppError('BAD_REQUEST');
    }

    const { contentType, brief, voice, analysis, section } = parsed.data;
    const trimmedBrief = brief.trim();

    // FR-GEN-02: at least one of brief or analysis is required.
    if (!trimmedBrief && !analysis) {
      throw new AppError('GEN_NO_INPUT');
    }

    const effectiveType: DetectedType =
      contentType === 'auto' ? (analysis?.contentType ?? 'song') : contentType;
    const { cap, aim } = computeTitleCap(voice);
    const adapter = getAdapterForRole('copyWriter');

    const baseInput: WriteCopyInput = {
      contentType,
      effectiveType,
      brief: trimmedBrief,
      analysis,
      voice,
      cap,
      aim,
      section,
    };

    const initialRaw = await callWriteWithSchemaRetry(adapter, baseInput, deadline);
    const kit: Partial<CopyKit> = {};
    const notices: string[] = [];
    const sectionNotices: Partial<Record<Section, string[]>> = {};

    const addNotice = (sec: Section, message: string) => {
      notices.push(message);
      sectionNotices[sec] = [...(sectionNotices[sec] ?? []), message];
    };

    const voiceTitles = voice?.titles ?? null;

    if (section === 'all' || section === 'titles') {
      const titlesObj = initialRaw as { titles: string[] };
      let enforced = enforceTitles(titlesObj.titles, cap, voiceTitles);

      if (enforced.needsRetry) {
        const retryRaw = (await callWriteWithSchemaRetry(
          adapter,
          {
            ...baseInput,
            section: 'titles',
            correctionNote: `Provide 5 distinct new titles, each ${cap} characters or fewer and not duplicating any voice title.`,
          },
          deadline,
        )) as { titles: string[] };
        enforced = enforceTitles(retryRaw.titles, cap, voiceTitles);
      }

      if (enforced.titles.length < 3) {
        throw new AppError('COPY_INVALID');
      }
      kit.titles = enforced.titles;
    }

    if (section === 'all' || section === 'description') {
      const descObj = initialRaw as { description: string };
      let description = descObj.description.trim();
      let descCheck = validateDescription(description);

      if (!descCheck.ok) {
        const issuesText = descCheck.issues
          .map((issue) =>
            issue === 'length'
              ? `length was ${descCheck.length} (must be 600 to 1200 characters)`
              : issue === 'placeholder'
                ? 'contained placeholder text'
                : 'contained a URL',
          )
          .join(', ');

        const retryRaw = (await callWriteWithSchemaRetry(
          adapter,
          {
            ...baseInput,
            section: 'description',
            correctionNote: `Previous description failed because: ${issuesText}. Fix all issues strictly.`,
          },
          deadline,
        )) as { description: string };
        description = retryRaw.description.trim();
        descCheck = validateDescription(description);
      }

      if (descCheck.hasPlaceholder || descCheck.hasUrl) {
        description = cleanDescriptionLines(description);
        descCheck = validateDescription(description);
      }
      if (descCheck.lengthIssue) {
        addNotice('description', CLIENT_MESSAGES.descriptionLengthNotice);
      }
      kit.description = description;
    }

    if (section === 'all' || section === 'hashtags') {
      const tagObj = initialRaw as { hashtags: string[] };
      let tagCheck = validateHashtags(tagObj.hashtags);

      if (tagCheck.needsRetry) {
        const retryRaw = (await callWriteWithSchemaRetry(
          adapter,
          {
            ...baseInput,
            section: 'hashtags',
            correctionNote:
              'Provide 8 to 12 unique hashtags (letters and digits only, no underscores, max 30 chars each).',
          },
          deadline,
        )) as { hashtags: string[] };
        tagCheck = validateHashtags(retryRaw.hashtags);
      }

      if (!tagCheck.acceptableAfterRetry) {
        throw new AppError('COPY_INVALID');
      }
      if (tagCheck.needsRetry) {
        addNotice('hashtags', CLIENT_MESSAGES.hashtagsShortNotice);
      }
      kit.hashtags = tagCheck.hashtags;
    }

    return jsonNoStore({
      kit,
      titleCap: cap,
      titleAim: aim,
      notices,
      sectionNotices,
    });
  } catch (err) {
    return errorJsonResponse(mapAdapterError(err));
  } finally {
    deadline.cleanup();
  }
}
