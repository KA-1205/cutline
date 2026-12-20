'use client';

import { useRef, useState, type ChangeEvent, type DragEvent, type KeyboardEvent } from 'react';
import { BRIEF_MAX, countChars, formatTimecode, VIDEO_MAX_BYTES } from '@/lib/limits';
import type { CapabilitiesResponse, ChannelVoice, ContentType } from '@/lib/schemas';

// R2: Panel "Your release" (Section 3.1.1, FR-INP, FR-CHN, FR-VID, UX-01..05, UX-07)

export type VideoMode = 'upload' | 'youtube';

export interface BusyStepState {
  steps: string[];
  activeIndex: number;
}

interface ReleasePanelProps {
  contentType: ContentType | 'auto';
  onContentTypeChange: (next: ContentType | 'auto') => void;
  brief: string;
  onBriefChange: (next: string) => void;
  onBriefBlur: () => void;
  briefError: string | null;
  onTrySample: () => void;
  channelText: string;
  onChannelTextChange: (next: string) => void;
  onChannelBlur: () => void;
  onReadChannel: () => void;
  onRemoveVoice: () => void;
  readingChannel: boolean;
  voice: ChannelVoice | null;
  channelStatus: { kind: 'ok' | 'warning' | 'error'; message: string } | null;
  capabilities: CapabilitiesResponse;
  videoMode: VideoMode;
  onVideoModeChange: (next: VideoMode) => void;
  selectedFile: File | null;
  selectedDuration: number | null;
  onFileSelected: (file: File | null) => void;
  videoLink: string;
  onVideoLinkChange: (next: string) => void;
  onVideoLinkBlur: () => void;
  videoError: string | null;
  videoNotice: string | null;
  canGenerate: boolean;
  busy: boolean;
  busyStep: BusyStepState | null;
  onGenerate: () => void;
  onCancel: () => void;
  formError: string | null;
}

const TYPE_OPTIONS: Array<{ value: ContentType | 'auto'; label: string; testId: string }> = [
  { value: 'auto', label: 'Auto-detect', testId: 'type-auto' },
  { value: 'song', label: 'Song', testId: 'type-song' },
  { value: 'film', label: 'Short film', testId: 'type-film' },
  { value: 'lyric', label: 'Lyric video', testId: 'type-lyric' },
  { value: 'amv', label: 'AMV', testId: 'type-amv' },
];

function formatFileSize(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(mb >= 10 ? 0 : 1)} MB`;
}

export function ReleasePanel({
  contentType,
  onContentTypeChange,
  brief,
  onBriefChange,
  onBriefBlur,
  briefError,
  onTrySample,
  channelText,
  onChannelTextChange,
  onChannelBlur,
  onReadChannel,
  onRemoveVoice,
  readingChannel,
  voice,
  channelStatus,
  capabilities,
  videoMode,
  onVideoModeChange,
  selectedFile,
  selectedDuration,
  onFileSelected,
  videoLink,
  onVideoLinkChange,
  onVideoLinkBlur,
  videoError,
  videoNotice,
  canGenerate,
  busy,
  busyStep,
  onGenerate,
  onCancel,
  formError,
}: ReleasePanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const briefCount = countChars(brief);
  const briefPct = Math.min(100, (briefCount / BRIEF_MAX) * 100);
  const briefBarTone =
    briefCount > BRIEF_MAX ? 'is-danger' : briefCount > BRIEF_MAX * 0.9 ? 'is-amber' : 'is-accent';
  const hasUploadCap = capabilities.videoUpload;
  const hasLinkCap = capabilities.youtubeLink;

  const handleChannelKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // FR-CHN-04, UX-07: Enter reads the channel.
    if (event.key === 'Enter') {
      event.preventDefault();
      if (!busy && !readingChannel && channelText.trim()) {
        onReadChannel();
      }
    }
  };

  const handleFileInput = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (file) onFileSelected(file);
    event.target.value = '';
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    const file = event.dataTransfer.files?.[0] ?? null;
    if (file) onFileSelected(file);
  };

  return (
    <section className="panel release-panel" aria-labelledby="release-heading">
      <div className="panel-header release-head">
        <div className="panel-title-group">
          <h2 id="release-heading" className="panel-title">
            Your release
          </h2>
          <span className="panel-kicker">Source</span>
        </div>
      </div>

      <div className="release-scroll">

      {/* Type chips (FR-INP-01) */}
      <div className="field-group">
        <span className="field-label" id="content-type-label">
          Type
        </span>
        <div className="chip-group" role="group" aria-labelledby="content-type-label">
          {TYPE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className="chip"
              data-testid={opt.testId}
              aria-pressed={contentType === opt.value}
              onClick={() => onContentTypeChange(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Brief textarea (FR-INP-02, FR-INP-06) */}
      <div className="field-group">
        <div className="field-label-row">
          <label htmlFor="brief-input" className="field-label">
            Brief
          </label>
          <span
            className={`counter${briefCount > BRIEF_MAX ? ' counter-danger' : ''}`}
            aria-live="polite"
          >
            {briefCount}/{BRIEF_MAX}
          </span>
        </div>
        <textarea
          id="brief-input"
          data-testid="brief"
          className="textarea"
          value={brief}
          // shortcut: FR-INP-02 requires native maxLength, which counts UTF-16 units; server re-checks Unicode code points.
          maxLength={BRIEF_MAX}
          placeholder="What is it about? Mention the mood, genre and any hook lines."
          onChange={(e) => onBriefChange(e.target.value)}
          onBlur={onBriefBlur}
        />
        <div className="meter-track" aria-hidden="true">
          <div className={`meter-fill ${briefBarTone}`} style={{ width: `${briefPct}%` }} />
        </div>
        <div className="field-label-row">
          <button
            type="button"
            className="btn-link"
            data-testid="sample"
            onClick={onTrySample}
          >
            Try a sample
          </button>
        </div>
        {briefError ? (
          <p className="inline-error" role="alert">
            {briefError}
          </p>
        ) : null}
      </div>

      {/* Channel voice (FR-CHN-01..07) */}
      <div className="field-group">
        <label htmlFor="channel-input" className="field-label">
          Channel (optional)
        </label>
        <div className="input-row">
          <input
            id="channel-input"
            data-testid="channel"
            type="text"
            className="input"
            value={channelText}
            placeholder="@handle or channel link"
            aria-invalid={channelStatus?.kind === 'error' || undefined}
            aria-describedby={channelStatus ? 'channel-status' : undefined}
            onChange={(e) => onChannelTextChange(e.target.value)}
            onBlur={onChannelBlur}
            onKeyDown={handleChannelKeyDown}
          />
          <button
            type="button"
            className="btn"
            data-testid="read-channel"
            disabled={busy || readingChannel || !channelText.trim()}
            onClick={onReadChannel}
          >
            {readingChannel ? 'Reading…' : 'Read channel'}
          </button>
        </div>
        {channelStatus ? (
          <p
            id="channel-status"
            className={
              channelStatus.kind === 'error'
                ? 'inline-error'
                : `status-line${channelStatus.kind === 'warning' ? ' is-warning' : ''}`
            }
            role={channelStatus.kind === 'error' ? 'alert' : 'status'}
          >
            {channelStatus.message}
          </p>
        ) : null}
        {voice ? (
          <div className="voice-inspector" aria-label="Active channel voice">
            <div className="voice-inspector-head">
              <span className="voice-inspector-name">
                {voice.name} ({voice.titles.length} titles)
              </span>
              <button
                type="button"
                className="btn-link"
                data-testid="remove-voice"
                onClick={onRemoveVoice}
              >
                Remove voice
              </button>
            </div>
            <ul className="voice-inspector-list">
              {voice.titles.slice(0, 3).map((sample, idx) => (
                <li key={`${idx}-${sample}`}>{sample}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      {/* Video (optional) — gated by capabilities (FR-CFG-07) */}
      {capabilities.video && (hasUploadCap || hasLinkCap) ? (
        <div className="field-group">
          <span className="field-label">Video (optional)</span>
          {hasUploadCap && hasLinkCap ? (
            <div className="segmented" role="group" aria-label="Video source">
              <button
                type="button"
                className="segmented-btn"
                aria-pressed={videoMode === 'upload'}
                onClick={() => onVideoModeChange('upload')}
              >
                Upload a file
              </button>
              <button
                type="button"
                className="segmented-btn"
                aria-pressed={videoMode === 'youtube'}
                onClick={() => onVideoModeChange('youtube')}
              >
                YouTube link
              </button>
            </div>
          ) : null}

          {videoMode === 'upload' && hasUploadCap ? (
            <>
              <div
                data-testid="video-drop"
                className={`dropzone${dragOver ? ' is-dragover' : ''}`}
                role="button"
                tabIndex={0}
                aria-label="Drop an MP4 or MOV, up to 60 seconds and 100 MB"
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
              >
                <p className="dropzone-text">
                  Drop an MP4 or MOV, up to 60 seconds and 100 MB
                </p>
                <span className="timecode-badge" aria-hidden="true">
                  <span className="timecode-dot" />
                  0:00 – 1:00 max
                </span>
                <span className="hint">Click to choose a file</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".mp4,.mov,video/mp4,video/quicktime"
                  className="visually-hidden"
                  data-testid="video-file-input"
                  onChange={handleFileInput}
                />
              </div>
              {selectedFile ? (
                <div className="file-summary">
                  <div className="file-summary-top">
                    <span className="file-summary-name">{selectedFile.name}</span>
                    <button
                      type="button"
                      className="btn-link"
                      onClick={() => onFileSelected(null)}
                    >
                      Remove
                    </button>
                  </div>
                  <div className="file-summary-meta">
                    <span>
                      {formatFileSize(selectedFile.size)}
                      {selectedFile.size > VIDEO_MAX_BYTES ? ' — over limit' : ''}
                    </span>
                    <span className="timecode-badge">
                      <span className="timecode-dot" />
                      {selectedDuration !== null
                        ? `${formatTimecode(selectedDuration)} / 1:00`
                        : 'Length unchecked'}
                    </span>
                  </div>
                </div>
              ) : null}
            </>
          ) : null}

          {videoMode === 'youtube' && hasLinkCap ? (
            <input
              id="video-link-input"
              data-testid="video-link"
              type="url"
              className="input"
              aria-label="YouTube link"
              value={videoLink}
              placeholder="https://youtube.com/watch?v=…"
              onChange={(e) => onVideoLinkChange(e.target.value)}
              onBlur={onVideoLinkBlur}
            />
          ) : null}

          <p className="hint">
            {videoMode === 'youtube'
              ? 'Only public YouTube videos work. Only the first 60 seconds are analysed.'
              : 'Only the first 60 seconds are analysed.'}
          </p>
          {videoNotice ? (
            <p className="inline-notice" role="status">
              {videoNotice}
            </p>
          ) : null}
          {videoError ? (
            <p className="inline-error" role="alert">
              {videoError}
            </p>
          ) : null}
        </div>
      ) : null}
      </div>

      {/* Pinned action footer so Generate, stepper, and errors stay visible without scrolling */}
      <div className="release-footer">
      <div className="actions-row">
        <button
          type="button"
          className="btn btn-primary release-generate-btn"
          data-testid="generate"
          disabled={!canGenerate}
          onClick={onGenerate}
        >
          {busy ? 'Working…' : 'Generate'}
        </button>
        {busy ? (
          <button
            type="button"
            className="btn"
            data-testid="cancel"
            onClick={onCancel}
          >
            Cancel
          </button>
        ) : null}
      </div>

      {/* Progress stepper (UX-01) */}
      {busyStep ? (
        <ol className="stepper" data-testid="progress" aria-live="polite">
          {busyStep.steps.map((label, idx) => {
            const stateClass =
              idx < busyStep.activeIndex
                ? 'is-done'
                : idx === busyStep.activeIndex
                  ? 'is-active'
                  : '';
            return (
              <li
                key={idx}
                className={`stepper-item ${stateClass}`}
                aria-current={idx === busyStep.activeIndex ? 'step' : undefined}
              >
                <span className="stepper-dot" aria-hidden="true" />
                <span>{label}</span>
              </li>
            );
          })}
        </ol>
      ) : null}

      {/* Error area (role=alert) */}
      {formError ? (
        <p className="inline-error" data-testid="error" role="alert" style={{ marginTop: 10 }}>
          {formError}
        </p>
      ) : null}
      </div>
    </section>
  );
}
