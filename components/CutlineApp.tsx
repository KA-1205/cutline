'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PRODUCT_NAME } from '@/lib/config';
import { DEFAULT_PRESET } from '@/lib/presets';
import { CLIENT_MESSAGES, formatErrorMessage, isAbortError } from '@/lib/errors';
import { BRIEF_MAX, countChars, VIDEO_MAX_BYTES, VIDEO_MAX_DURATION_SEC } from '@/lib/limits';
import { buildPostMessage, buildReleaseKitMarkdown } from '@/lib/message';
import type {
  AnalyzeResponse,
  CapabilitiesResponse,
  ChannelResponse,
  ChannelVoice,
  ContentType,
  CopyKit,
  Destination,
  GenerateResponse,
  Section,
  VideoAnalysis,
} from '@/lib/schemas';
import { parseChannelInput, parseVideoLink } from '@/lib/youtube';
import { AnalysisPanel } from './AnalysisPanel';
import { copyToClipboard } from './clipboard';
import { CopyPanels, CopySkeletons } from './CopyPanels';
import { PostPanel, type DestinationStatus } from './PostPanel';
import { ReleasePanel, type BusyStepState, type VideoMode } from './ReleasePanel';

// React-memory-only page state (FR-EDT-08, Section 3.5).

interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
  };
}

interface UploadSessionResponse {
  uploadUrl: string;
  method: string;
  headers: Record<string, string>;
}

interface UploadedFileResult {
  file?: {
    name?: string;
    uri?: string;
    mimeType?: string;
  };
}

function readErrorMessage(payload: unknown, fallback = formatErrorMessage('INTERNAL')): string {
  if (payload && typeof payload === 'object') {
    const err = (payload as ApiErrorPayload).error;
    if (err && typeof err.message === 'string' && err.message.trim()) {
      return err.message;
    }
  }
  return fallback;
}

function isAllowedVideoFile(file: File): boolean {
  const lowerName = file.name.toLowerCase();
  const mimeOk = file.type === 'video/mp4' || file.type === 'video/quicktime';
  const extOk = lowerName.endsWith('.mp4') || lowerName.endsWith('.mov');
  return mimeOk || (file.type === '' && extOk);
}

function detectMimeType(file: File): 'video/mp4' | 'video/quicktime' {
  if (file.type === 'video/quicktime' || file.name.toLowerCase().endsWith('.mov')) {
    return 'video/quicktime';
  }
  return 'video/mp4';
}

function probeVideoDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    let settled = false;

    const finish = (value: number | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
      resolve(value);
    };

    const timer = setTimeout(() => finish(null), 4000);
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      const duration = video.duration;
      finish(Number.isFinite(duration) && duration > 0 ? duration : null);
    };
    video.onerror = () => finish(null);
    video.src = url;
  });
}

interface CutlineAppProps {
  initialCapabilities: CapabilitiesResponse;
  initialPreset?: {
    contentType: ContentType;
    brief: string;
    channelHandle?: string;
    videoLink?: string;
  } | null;
  showHeader?: boolean;
}

export function CutlineApp({
  initialCapabilities,
  initialPreset = null,
  showHeader = true,
}: CutlineAppProps) {
  const [capabilities, setCapabilities] = useState<CapabilitiesResponse>(initialCapabilities);
  const [contentType, setContentType] = useState<ContentType | 'auto'>(
    initialPreset?.contentType ?? 'auto',
  );
  const [brief, setBrief] = useState(initialPreset?.brief ?? '');
  const [briefError, setBriefError] = useState<string | null>(null);

  const [channelText, setChannelText] = useState(initialPreset?.channelHandle ?? '');
  const [voice, setVoice] = useState<ChannelVoice | null>(null);
  const [readingChannel, setReadingChannel] = useState(false);
  const [channelStatus, setChannelStatus] = useState<{
    kind: 'ok' | 'warning' | 'error';
    message: string;
  } | null>(null);

  const hasInitialLink = Boolean(initialPreset?.videoLink && initialCapabilities.youtubeLink);
  const [videoMode, setVideoMode] = useState<VideoMode>(hasInitialLink ? 'youtube' : 'upload');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedDuration, setSelectedDuration] = useState<number | null>(null);
  const [videoLink, setVideoLink] = useState(
    hasInitialLink ? (initialPreset?.videoLink ?? '') : '',
  );
  const [videoError, setVideoError] = useState<string | null>(null);
  const [videoNotice, setVideoNotice] = useState<string | null>(null);

  const [analysis, setAnalysis] = useState<VideoAnalysis | null>(null);
  const [analysisNotices, setAnalysisNotices] = useState<string[]>([]);
  const [analysisChanged, setAnalysisChanged] = useState(false);

  const [kit, setKit] = useState<CopyKit | null>(null);
  const [previous, setPrevious] = useState<Partial<CopyKit>>({});
  const [titleCap, setTitleCap] = useState(85);
  const [titleAim, setTitleAim] = useState(60);
  const [selectedTitleIndex, setSelectedTitleIndex] = useState(0);
  const [genericTitles, setGenericTitles] = useState<string[] | null>(null);
  const [comparingLoading, setComparingLoading] = useState(false);

  const [postLink, setPostLink] = useState('');
  const [selectedDestinations, setSelectedDestinations] = useState<Record<Destination, boolean>>({
    discord: false,
    telegram: false,
  });
  const [previewText, setPreviewText] = useState('');
  const [previewEdited, setPreviewEdited] = useState(false);
  const [posting, setPosting] = useState(false);
  const [postStatuses, setPostStatuses] = useState<Partial<Record<Destination, DestinationStatus>>>(
    {},
  );
  const [postError, setPostError] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [busyStep, setBusyStep] = useState<BusyStepState | null>(null);
  const [writingSkeletons, setWritingSkeletons] = useState(false);
  const [regeneratingSection, setRegeneratingSection] = useState<Section | null>(null);

  const [sectionNotices, setSectionNotices] = useState<Partial<Record<Section, string[]>>>({});
  const [sectionErrors, setSectionErrors] = useState<Partial<Record<Section, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const regenAbortRef = useRef<AbortController | null>(null);
  const compareAbortRef = useRef<AbortController | null>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);

  const abortSecondaryRequests = useCallback(() => {
    regenAbortRef.current?.abort();
    regenAbortRef.current = null;
    compareAbortRef.current?.abort();
    compareAbortRef.current = null;
    setRegeneratingSection(null);
    setComparingLoading(false);
  }, []);

  const showToast = useCallback((message: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(message);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 2500);
  }, []);

  // FR-CFG-07: fetch capabilities on load.
  useEffect(() => {
    let active = true;
    fetch('/api/capabilities', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: CapabilitiesResponse | null) => {
        if (!active || !data) return;
        setCapabilities(data);
        setSelectedDestinations({
          discord: data.discord,
          telegram: data.telegram,
        });
        if (!data.videoUpload && data.youtubeLink) {
          setVideoMode('youtube');
        }
      })
      .catch(() => {
        // Keep safe defaults if capabilities fetch fails.
      });
    return () => {
      active = false;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // FR-PST-05: auto-rebuild post preview unless manually edited.
  const builtPreview = useMemo(() => {
    if (!kit) return '';
    const title = kit.titles[selectedTitleIndex] ?? kit.titles[0] ?? '';
    return buildPostMessage({
      title,
      description: kit.description,
      hashtags: kit.hashtags,
      videoLink: postLink.trim(),
    });
  }, [kit, selectedTitleIndex, postLink]);

  useEffect(() => {
    if (kit && !previewEdited) {
      setPreviewText(builtPreview);
    }
  }, [kit, previewEdited, builtPreview]);

  const validateBrief = (value: string): boolean => {
    if (countChars(value) > BRIEF_MAX) {
      setBriefError(CLIENT_MESSAGES.briefTooLong);
      return false;
    }
    setBriefError(null);
    return true;
  };

  const handleVideoModeChange = (next: VideoMode) => {
    setVideoMode(next);
    setVideoError(null);
    setVideoNotice(null);
    setAnalysis(null);
    setAnalysisNotices([]);
    setAnalysisChanged(false);
    // FR-INP-04: mutually exclusive upload and link.
    if (next === 'upload') {
      setVideoLink('');
    } else {
      setSelectedFile(null);
      setSelectedDuration(null);
    }
  };

  const handleFileSelected = async (file: File | null) => {
    setVideoError(null);
    setVideoNotice(null);
    if (!file) {
      setSelectedFile(null);
      setSelectedDuration(null);
      setAnalysis(null);
      setAnalysisNotices([]);
      setAnalysisChanged(false);
      return;
    }

    // FR-VID-01: type and size checks.
    if (!isAllowedVideoFile(file)) {
      setSelectedFile(null);
      setSelectedDuration(null);
      setVideoError(formatErrorMessage('VIDEO_TYPE'));
      return;
    }
    if (file.size > VIDEO_MAX_BYTES) {
      setSelectedFile(null);
      setSelectedDuration(null);
      setVideoError(formatErrorMessage('VIDEO_TOO_LARGE'));
      return;
    }

    // FR-VID-02: off-screen <video> duration check.
    const duration = await probeVideoDuration(file);
    if (duration === null) {
      setVideoNotice(CLIENT_MESSAGES.durationUnchecked);
    } else if (duration > VIDEO_MAX_DURATION_SEC) {
      setSelectedFile(null);
      setSelectedDuration(null);
      setVideoError(formatErrorMessage('VIDEO_TOO_LONG'));
      return;
    }

    setVideoLink('');
    setSelectedFile(file);
    setSelectedDuration(duration);
  };

  const handleVideoLinkChange = (next: string) => {
    setVideoLink(next);
    setAnalysis(null);
    setAnalysisNotices([]);
    setAnalysisChanged(false);
    if (next.trim()) {
      setSelectedFile(null);
      setSelectedDuration(null);
      setVideoNotice(null);
    }
    if (videoError) setVideoError(null);
  };

  const handleVideoLinkBlur = () => {
    if (!videoLink.trim()) {
      setVideoError(null);
      return;
    }
    if (!parseVideoLink(videoLink)) {
      setVideoError(formatErrorMessage('LINK_INVALID'));
    } else {
      setVideoError(null);
    }
  };

  const handleChannelTextChange = (next: string) => {
    compareAbortRef.current?.abort();
    compareAbortRef.current = null;
    setComparingLoading(false);
    setChannelText(next);
    // FR-CHN-07, FR-EDT-05: editing channel text clears the active voice and comparison.
    setVoice(null);
    setGenericTitles(null);
    setChannelStatus(null);
  };

  const handleRemoveVoice = () => {
    compareAbortRef.current?.abort();
    compareAbortRef.current = null;
    setComparingLoading(false);
    setVoice(null);
    setGenericTitles(null);
    setChannelStatus(null);
  };

  const readChannelInternal = async (signal?: AbortSignal): Promise<ChannelVoice | null> => {
    const query = channelText.trim();
    if (!query) return null;

    if (!parseChannelInput(query)) {
      setVoice(null);
      setGenericTitles(null);
      setChannelStatus({ kind: 'error', message: formatErrorMessage('CHANNEL_INVALID') });
      return null;
    }

    setReadingChannel(true);
    try {
      const res = await fetch(`/api/channel?q=${encodeURIComponent(query)}`, {
        cache: 'no-store',
        signal,
      });
      const data = (await res.json()) as ChannelResponse & ApiErrorPayload;
      if (!res.ok) {
        setVoice(null);
        setGenericTitles(null);
        setChannelStatus({
          kind: 'warning',
          message: readErrorMessage(data, formatErrorMessage('CHANNEL_BLOCKED')),
        });
        return null;
      }

      if (!data.voiceUsable) {
        setVoice(null);
        setGenericTitles(null);
        setChannelStatus({
          kind: 'warning',
          message:
            data.warning ??
            `Only ${data.titles.length} recent titles found, not enough to match a voice. Writing without a channel voice.`,
        });
        return null;
      }

      const nextVoice: ChannelVoice = { name: data.name, titles: data.titles };
      setVoice(nextVoice);
      setChannelStatus({
        kind: 'ok',
        message: `Matching the voice of ${data.name} · ${data.titles.length} recent titles read`,
      });
      return nextVoice;
    } catch (err) {
      if (isAbortError(err)) throw err;
      setVoice(null);
      setGenericTitles(null);
      setChannelStatus({
        kind: 'warning',
        message: formatErrorMessage('CHANNEL_BLOCKED'),
      });
      return null;
    } finally {
      setReadingChannel(false);
    }
  };

  const handleReadChannel = () => {
    void readChannelInternal();
  };

  const handleChannelBlur = () => {
    if (!channelText.trim()) return;
    if (!parseChannelInput(channelText)) {
      setChannelStatus({ kind: 'error', message: formatErrorMessage('CHANNEL_INVALID') });
    }
  };

  const normalizedVideoLink = videoLink.trim() ? parseVideoLink(videoLink) : null;
  const hasValidVideo = Boolean(
    capabilities.video &&
      ((videoMode === 'upload' && capabilities.videoUpload && selectedFile) ||
        (videoMode === 'youtube' && capabilities.youtubeLink && normalizedVideoLink)),
  );
  const canGenerate =
    !busy && (brief.trim().length > 0 || hasValidVideo) && countChars(brief) <= BRIEF_MAX;

  const uploadFileViaXhr = (
    file: File,
    session: UploadSessionResponse,
    onProgress: (percent: number) => void,
  ): Promise<{ name: string; uri: string; mimeType: 'video/mp4' | 'video/quicktime' }> => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhrRef.current = xhr;
      xhr.open(session.method || 'POST', session.uploadUrl);
      for (const [key, val] of Object.entries(session.headers)) {
        xhr.setRequestHeader(key, val);
      }

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
        }
      };

      xhr.onload = () => {
        xhrRef.current = null;
        if (xhr.status < 200 || xhr.status >= 300) {
          reject(new Error(CLIENT_MESSAGES.uploadFailed));
          return;
        }
        try {
          const parsed = JSON.parse(xhr.responseText) as UploadedFileResult;
          const name = parsed.file?.name;
          const uri = parsed.file?.uri;
          if (!name || !uri) {
            reject(new Error(CLIENT_MESSAGES.uploadFailed));
            return;
          }
          resolve({ name, uri, mimeType: detectMimeType(file) });
        } catch {
          reject(new Error(CLIENT_MESSAGES.uploadFailed));
        }
      };

      xhr.onerror = () => {
        xhrRef.current = null;
        reject(new Error(CLIENT_MESSAGES.uploadFailed));
      };
      xhr.onabort = () => {
        xhrRef.current = null;
        reject(new DOMException('Aborted', 'AbortError'));
      };
      xhr.send(file);
    });
  };

  const applyGeneratedKit = (
    data: GenerateResponse,
    mode: 'all' | Section,
    saveUndo: boolean,
  ) => {
    setTitleCap(data.titleCap);
    setTitleAim(data.titleAim);

    if (mode === 'all') {
      if (saveUndo && kit) {
        setPrevious({
          titles: kit.titles,
          description: kit.description,
          hashtags: kit.hashtags,
        });
      }
      const nextKit: CopyKit = {
        titles: data.kit.titles ?? kit?.titles ?? [],
        description: data.kit.description ?? kit?.description ?? '',
        hashtags: data.kit.hashtags ?? kit?.hashtags ?? [],
      };
      setKit(nextKit);
      setSelectedTitleIndex(0);
      setGenericTitles(null);
      setSectionNotices(data.sectionNotices ?? {});
      setSectionErrors({});
      return;
    }

    if (!kit) return;
    setPrevious((prev) => ({
      ...prev,
      [mode]: kit[mode],
    }));
    setKit((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        [mode]: data.kit[mode] ?? prev[mode],
      };
    });
    if (mode === 'titles') {
      setSelectedTitleIndex(0);
      setGenericTitles(null);
    }
    setSectionNotices((prev) => ({
      ...prev,
      [mode]: data.sectionNotices?.[mode] ?? [],
    }));
    setSectionErrors((prev) => {
      const next = { ...prev };
      delete next[mode];
      return next;
    });
  };

  const handleGenerate = async () => {
    setFormError(null);
    if (!validateBrief(brief)) return;

    if (videoMode === 'youtube' && videoLink.trim() && !normalizedVideoLink) {
      setVideoError(formatErrorMessage('LINK_INVALID'));
      return;
    }

    if (!brief.trim() && !hasValidVideo) {
      setFormError(formatErrorMessage('GEN_NO_INPUT'));
      return;
    }

    abortSecondaryRequests();
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);

    const hasUpload = videoMode === 'upload' && Boolean(selectedFile) && capabilities.videoUpload;
    const hasLink = videoMode === 'youtube' && Boolean(normalizedVideoLink) && capabilities.youtubeLink;

    try {
      // FR-CHN-09: if channel text is present without a read voice, read it first; failures do not block.
      let activeVoice = voice;
      if (channelText.trim() && !activeVoice) {
        activeVoice = await readChannelInternal(controller.signal);
      }

      // Only attach analysis when this Generate run actually analyses a video;
      // editing R3 uses handleUpdateCopyFromAnalysis (FR-EDT-04).
      let activeAnalysis: VideoAnalysis | null = null;

      if (hasUpload && selectedFile) {
        setBusyStep({
          steps: ['Uploading 0%', 'Analysing the video', 'Writing copy'],
          activeIndex: 0,
        });

        const sessionRes = await fetch('/api/upload/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName: selectedFile.name,
            mimeType: detectMimeType(selectedFile),
            sizeBytes: selectedFile.size,
          }),
          signal: controller.signal,
        });
        const sessionData = (await sessionRes.json()) as UploadSessionResponse & ApiErrorPayload;
        if (!sessionRes.ok) {
          throw new Error(readErrorMessage(sessionData, CLIENT_MESSAGES.uploadFailed));
        }

        const uploaded = await uploadFileViaXhr(selectedFile, sessionData, (percent) => {
          setBusyStep({
            steps: [`Uploading ${percent}%`, 'Analysing the video', 'Writing copy'],
            activeIndex: 0,
          });
        });

        setBusyStep({
          steps: ['Uploading 100%', 'Analysing the video', 'Writing copy'],
          activeIndex: 1,
        });

        const analyzeRes = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            source: {
              kind: 'upload',
              fileUri: uploaded.uri,
              fileName: uploaded.name,
              mimeType: uploaded.mimeType,
            },
          }),
          signal: controller.signal,
        });
        const analyzeData = (await analyzeRes.json()) as AnalyzeResponse & ApiErrorPayload;
        if (!analyzeRes.ok) {
          throw new Error(readErrorMessage(analyzeData, formatErrorMessage('VIDEO_UNREADABLE')));
        }

        activeAnalysis = analyzeData.analysis;
        setAnalysis(analyzeData.analysis);
        setAnalysisNotices(analyzeData.notices);
        setAnalysisChanged(false);

        setBusyStep({
          steps: ['Uploading 100%', 'Analysing the video', 'Writing copy'],
          activeIndex: 2,
        });
      } else if (hasLink && normalizedVideoLink) {
        setBusyStep({
          steps: ['Analysing the video', 'Writing copy'],
          activeIndex: 0,
        });

        const analyzeRes = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            source: {
              kind: 'youtube',
              url: normalizedVideoLink,
            },
          }),
          signal: controller.signal,
        });
        const analyzeData = (await analyzeRes.json()) as AnalyzeResponse & ApiErrorPayload;
        if (!analyzeRes.ok) {
          throw new Error(readErrorMessage(analyzeData, formatErrorMessage('VIDEO_UNAVAILABLE')));
        }

        activeAnalysis = analyzeData.analysis;
        setAnalysis(analyzeData.analysis);
        setAnalysisNotices(analyzeData.notices);
        setAnalysisChanged(false);
        // FR-PST-02: pre-fill post-link with normalised YouTube URL.
        setPostLink(normalizedVideoLink);

        setBusyStep({
          steps: ['Analysing the video', 'Writing copy'],
          activeIndex: 1,
        });
      } else {
        setBusyStep({
          steps: ['Writing copy'],
          activeIndex: 0,
        });
      }

      setWritingSkeletons(true);
      const genRes = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contentType,
          brief,
          voice: activeVoice,
          analysis: activeAnalysis,
          section: 'all',
        }),
        signal: controller.signal,
      });
      const genData = (await genRes.json()) as GenerateResponse & ApiErrorPayload;
      if (!genRes.ok) {
        throw new Error(readErrorMessage(genData));
      }

      applyGeneratedKit(genData, 'all', Boolean(kit));
    } catch (err) {
      if (!isAbortError(err)) {
        setFormError(err instanceof Error ? err.message : formatErrorMessage('INTERNAL'));
      }
    } finally {
      abortRef.current = null;
      xhrRef.current = null;
      setBusy(false);
      setBusyStep(null);
      setWritingSkeletons(false);
    }
  };

  // FR-VID-11: abort all in-flight requests and keep inputs.
  const handleCancel = () => {
    abortRef.current?.abort();
    xhrRef.current?.abort();
    abortSecondaryRequests();
    abortRef.current = null;
    xhrRef.current = null;
    setBusy(false);
    setBusyStep(null);
    setWritingSkeletons(false);
  };

  // FR-EDT-04: update all three sections from edited analysis.
  const handleUpdateCopyFromAnalysis = async () => {
    if (!analysis || busy) return;
    abortSecondaryRequests();
    setFormError(null);
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setBusyStep({ steps: ['Writing copy'], activeIndex: 0 });
    setWritingSkeletons(true);

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contentType,
          brief,
          voice,
          analysis,
          section: 'all',
        }),
        signal: controller.signal,
      });
      const data = (await res.json()) as GenerateResponse & ApiErrorPayload;
      if (!res.ok) {
        throw new Error(readErrorMessage(data));
      }
      applyGeneratedKit(data, 'all', true);
      setAnalysisChanged(false);
    } catch (err) {
      if (!isAbortError(err)) {
        setFormError(err instanceof Error ? err.message : formatErrorMessage('INTERNAL'));
      }
    } finally {
      abortRef.current = null;
      setBusy(false);
      setBusyStep(null);
      setWritingSkeletons(false);
    }
  };

  // FR-EDT-02: regenerate a single section.
  const handleRegenerateSection = async (section: Section) => {
    if (!kit || busy || regeneratingSection) return;
    if (section === 'titles') {
      compareAbortRef.current?.abort();
      compareAbortRef.current = null;
      setComparingLoading(false);
    }
    const controller = new AbortController();
    regenAbortRef.current = controller;
    setRegeneratingSection(section);
    setSectionErrors((prev) => {
      const next = { ...prev };
      delete next[section];
      return next;
    });

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contentType,
          brief,
          voice,
          analysis,
          section,
        }),
        signal: controller.signal,
      });
      const data = (await res.json()) as GenerateResponse & ApiErrorPayload;
      if (controller.signal.aborted) return;
      if (!res.ok) {
        setSectionErrors((prev) => ({ ...prev, [section]: readErrorMessage(data) }));
        return;
      }
      applyGeneratedKit(data, section, true);
    } catch (err) {
      if (isAbortError(err)) return;
      setSectionErrors((prev) => ({
        ...prev,
        [section]: formatErrorMessage('INTERNAL'),
      }));
    } finally {
      if (regenAbortRef.current === controller) {
        regenAbortRef.current = null;
        setRegeneratingSection(null);
      }
    }
  };

  // FR-EDT-03: one-level undo per section.
  const handleUndo = (section: Section) => {
    const prevValue = previous[section];
    if (!kit || prevValue === undefined) return;
    setKit((current) => {
      if (!current) return current;
      return { ...current, [section]: prevValue };
    });
    setPrevious((prev) => {
      const next = { ...prev };
      delete next[section];
      return next;
    });
    if (section === 'titles') {
      setSelectedTitleIndex(0);
      setGenericTitles(null);
    }
  };

  // FR-EDT-05, FR-GEN-12: compare with generic titles (voice: null).
  const handleCompare = async () => {
    if (!voice || !kit || comparingLoading) return;
    compareAbortRef.current?.abort();
    const controller = new AbortController();
    compareAbortRef.current = controller;
    setComparingLoading(true);
    setSectionErrors((prev) => {
      const next = { ...prev };
      delete next.titles;
      return next;
    });

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contentType,
          brief,
          voice: null,
          analysis,
          section: 'titles',
        }),
        signal: controller.signal,
      });
      const data = (await res.json()) as GenerateResponse & ApiErrorPayload;
      if (controller.signal.aborted) return;
      if (!res.ok) {
        setSectionErrors((prev) => ({ ...prev, titles: readErrorMessage(data) }));
        return;
      }
      setGenericTitles(data.kit.titles ?? []);
    } catch (err) {
      if (isAbortError(err)) return;
      setSectionErrors((prev) => ({ ...prev, titles: formatErrorMessage('INTERNAL') }));
    } finally {
      if (compareAbortRef.current === controller) {
        compareAbortRef.current = null;
        setComparingLoading(false);
      }
    }
  };

  const handleCopy = async (text: string) => {
    const ok = await copyToClipboard(text);
    if (ok) showToast('Copied');
  };

  const handleCopyFullKit = async () => {
    if (!kit) return;
    const markdown = buildReleaseKitMarkdown({
      titles: kit.titles,
      selectedTitleIndex,
      description: kit.description,
      hashtags: kit.hashtags,
    });
    const ok = await copyToClipboard(markdown);
    if (ok) showToast('Copied full release kit');
  };

  const handleToggleDestination = (dest: Destination) => {
    setSelectedDestinations((prev) => ({ ...prev, [dest]: !prev[dest] }));
  };

  // FR-PST-07, FR-PST-08: post message to ticked destinations.
  const handlePost = async () => {
    const destinations: Destination[] = [];
    if (capabilities.discord && selectedDestinations.discord) destinations.push('discord');
    if (capabilities.telegram && selectedDestinations.telegram) destinations.push('telegram');
    if (destinations.length === 0) return;

    setPosting(true);
    setPostError(null);

    try {
      const res = await fetch('/api/post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destinations,
          text: previewText,
          videoLink: postLink.trim(),
        }),
      });
      const data = (await res.json()) as {
        results?: Partial<Record<Destination, { ok: boolean; code?: string; message?: string }>>;
      } & ApiErrorPayload;

      if (!res.ok) {
        setPostError(readErrorMessage(data));
        return;
      }

      const nextStatuses: Partial<Record<Destination, DestinationStatus>> = { ...postStatuses };
      const nextSelected = { ...selectedDestinations };
      const toastMessages: string[] = [];

      for (const dest of destinations) {
        const result = data.results?.[dest];
        const label = dest === 'discord' ? 'Discord' : 'Telegram';
        if (result?.ok) {
          const msg = `Posted to ${label}`;
          nextStatuses[dest] = { kind: 'ok', message: msg };
          // FR-PST-08: untick succeeded destination automatically.
          nextSelected[dest] = false;
          toastMessages.push(msg);
        } else {
          nextStatuses[dest] = {
            kind: 'error',
            message: result?.message ?? formatErrorMessage('POST_FAILED', dest),
          };
        }
      }

      setPostStatuses(nextStatuses);
      setSelectedDestinations(nextSelected);
      if (toastMessages.length > 0) {
        showToast(toastMessages.join(' · '));
      }
    } catch {
      setPostError(formatErrorMessage('INTERNAL'));
    } finally {
      setPosting(false);
    }
  };

  const body = (
    <>
      {showHeader ? (
        <header className="site-header">
          <h1 className="site-title">{PRODUCT_NAME}</h1>
          <p className="site-tagline">Titles, description and hashtags for your next upload.</p>
        </header>
      ) : null}

      <main className="workspace-grid">
        {/* R2: Sticky left column */}
        <div className="left-column">
          <ReleasePanel
            contentType={contentType}
            onContentTypeChange={setContentType}
            brief={brief}
            onBriefChange={(next) => {
              setBrief(next);
              if (briefError) validateBrief(next);
            }}
            onBriefBlur={() => {
              validateBrief(brief);
            }}
            briefError={briefError}
            onTrySample={() => {
              setContentType(DEFAULT_PRESET.contentType);
              setBrief(DEFAULT_PRESET.brief);
              setBriefError(null);
              if (DEFAULT_PRESET.prefillChannelHandle) {
                handleChannelTextChange(DEFAULT_PRESET.prefillChannelHandle);
              }
              if (capabilities.youtubeLink && DEFAULT_PRESET.videoLink) {
                handleVideoModeChange('youtube');
                handleVideoLinkChange(DEFAULT_PRESET.videoLink);
              }
            }}
            channelText={channelText}
            onChannelTextChange={handleChannelTextChange}
            onChannelBlur={handleChannelBlur}
            onReadChannel={handleReadChannel}
            onRemoveVoice={handleRemoveVoice}
            readingChannel={readingChannel}
            voice={voice}
            channelStatus={channelStatus}
            capabilities={capabilities}
            videoMode={videoMode}
            onVideoModeChange={handleVideoModeChange}
            selectedFile={selectedFile}
            selectedDuration={selectedDuration}
            onFileSelected={handleFileSelected}
            videoLink={videoLink}
            onVideoLinkChange={handleVideoLinkChange}
            onVideoLinkBlur={handleVideoLinkBlur}
            videoError={videoError}
            videoNotice={videoNotice}
            canGenerate={canGenerate}
            busy={busy}
            busyStep={busyStep}
            onGenerate={handleGenerate}
            onCancel={handleCancel}
            formError={formError}
          />
        </div>

        {/* R3–R7: Stacked right column */}
        <div className={`right-column${analysis ? ' has-analysis' : ''}`}>
          {analysis ? (
            <AnalysisPanel
              analysis={analysis}
              notices={analysisNotices}
              changed={analysisChanged}
              busy={busy}
              briefDiffers={
                analysis.summary.trim().length > 0 &&
                brief.trim().toLowerCase() !== analysis.summary.trim().toLowerCase()
              }
              onChange={(next) => {
                setAnalysis(next);
                setAnalysisChanged(true);
              }}
              onUpdateCopy={handleUpdateCopyFromAnalysis}
              onUpdateBrief={() => {
                setBrief(analysis.summary.trim());
                setBriefError(null);
                showToast('Brief updated');
              }}
            />
          ) : null}

          {writingSkeletons ? (
            <CopySkeletons />
          ) : kit ? (
            <>
              <div className="desk-bar" role="region" aria-label="Publishing desk controls">
                <div className="desk-bar-meta">
                  <span className="desk-bar-label">Publishing desk</span>
                  <span className="desk-bar-pill">{kit.titles.length} titles</span>
                  <span className="desk-bar-pill">{countChars(kit.description)} desc chars</span>
                  <span className="desk-bar-pill">{kit.hashtags.length} tags</span>
                </div>
                <button
                  type="button"
                  className="btn btn-ink btn-sm"
                  data-testid="copy-full-kit"
                  onClick={handleCopyFullKit}
                >
                  Copy full release kit (.md)
                </button>
              </div>
              <CopyPanels
                kit={kit}
                titleCap={titleCap}
                titleAim={titleAim}
                selectedTitleIndex={selectedTitleIndex}
                onSelectTitle={setSelectedTitleIndex}
                hasVoice={voice !== null}
                genericTitles={genericTitles}
                comparingLoading={comparingLoading}
                onCompare={handleCompare}
                onHideCompare={() => setGenericTitles(null)}
                previous={previous}
                onUndo={handleUndo}
                onRegenerate={handleRegenerateSection}
                regeneratingSection={regeneratingSection}
                busy={busy}
                sectionNotices={sectionNotices}
                sectionErrors={sectionErrors}
                onCopy={handleCopy}
                postSlot={
                  <PostPanel
                    postLink={postLink}
                    onPostLinkChange={setPostLink}
                    capabilities={capabilities}
                    selectedDestinations={selectedDestinations}
                    onToggleDestination={handleToggleDestination}
                    previewText={previewText}
                    onPreviewChange={(next) => {
                      setPreviewText(next);
                      setPreviewEdited(true);
                    }}
                    previewEdited={previewEdited}
                    onResetPreview={() => {
                      setPreviewEdited(false);
                      setPreviewText(builtPreview);
                    }}
                    posting={posting}
                    onPost={handlePost}
                    postStatuses={postStatuses}
                    postError={postError}
                  />
                }
              />
            </>
          ) : !analysis ? (
            <section className="panel empty-state">
              <p className="empty-state-copy">
                Your copy shows up here. Add a brief or a video, then press Generate.
              </p>
              <p className="empty-state-sub">
                Each release includes a mobile cutoff check (about 60 chars) and one-click Markdown export.
              </p>
              <ul className="empty-hints" aria-label="Included in each generation">
                <li>5 titles with mobile cutoff meters</li>
                <li>1 formatted description (600–1200)</li>
                <li>8–12 hashtags</li>
              </ul>
            </section>
          ) : null}
        </div>
      </main>

      {toast ? (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      ) : null}
    </>
  );

  return showHeader ? <div className="page-shell">{body}</div> : body;
}
