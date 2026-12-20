'use client';

import type { DetectedType, KeyMoment, VideoAnalysis } from '@/lib/schemas';

// R3: Panel "What we saw in the video" (Section 3.1.1, FR-EDT-04, FR-VID-10)

interface AnalysisPanelProps {
  analysis: VideoAnalysis;
  notices: string[];
  changed: boolean;
  busy: boolean;
  briefDiffers: boolean;
  onChange: (next: VideoAnalysis) => void;
  onUpdateCopy: () => void;
  onUpdateBrief: () => void;
}

const DETECTED_TYPES: Array<{ value: DetectedType; label: string }> = [
  { value: 'song', label: 'Song' },
  { value: 'film', label: 'Short film' },
  { value: 'lyric', label: 'Lyric video' },
  { value: 'amv', label: 'AMV' },
  { value: 'other', label: 'Other' },
];

export function AnalysisPanel({
  analysis,
  notices,
  changed,
  busy,
  briefDiffers,
  onChange,
  onUpdateCopy,
  onUpdateBrief,
}: AnalysisPanelProps) {
  const updateMoment = (index: number, patch: Partial<KeyMoment>) => {
    const nextMoments = analysis.keyMoments.map((m, i) => (i === index ? { ...m, ...patch } : m));
    onChange({ ...analysis, keyMoments: nextMoments });
  };

  const addMoment = () => {
    if (analysis.keyMoments.length >= 6) return;
    onChange({
      ...analysis,
      keyMoments: [...analysis.keyMoments, { time: '0:00', note: '' }],
    });
  };

  const removeMoment = (index: number) => {
    onChange({
      ...analysis,
      keyMoments: analysis.keyMoments.filter((_, i) => i !== index),
    });
  };

  const handleOnScreenChange = (value: string) => {
    const lines = value.split('\n').slice(0, 10);
    onChange({ ...analysis, onScreenText: lines });
  };

  return (
    <section className="panel analysis-panel" aria-labelledby="analysis-heading">
      <div className="panel-header analysis-head">
        <div className="analysis-title-row">
          <h2 id="analysis-heading" className="panel-title">
            What we saw in the video
          </h2>
          {notices.map((notice, idx) => (
            <span key={idx} className="analysis-notice-pill">
              {notice}
            </span>
          ))}
        </div>
        <div className="analysis-actions">
          <button
            type="button"
            className="btn btn-sm"
            data-testid="update-brief"
            disabled={!briefDiffers || busy}
            title="Copy video summary into your Brief"
            onClick={onUpdateBrief}
          >
            Update brief
          </button>
          <button
            type="button"
            className="btn btn-sm"
            data-testid="update-copy"
            disabled={!changed || busy}
            onClick={onUpdateCopy}
          >
            Update copy
          </button>
        </div>
      </div>

      {/* Compact 3-column metadata row */}
      <div className="analysis-meta-row">
        <div className="analysis-field">
          <label htmlFor="analysis-type" className="analysis-label">
            Content type
          </label>
          <select
            id="analysis-type"
            className="select analysis-control"
            value={analysis.contentType}
            onChange={(e) =>
              onChange({ ...analysis, contentType: e.target.value as DetectedType })
            }
          >
            {DETECTED_TYPES.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="analysis-field">
          <label htmlFor="analysis-mood" className="analysis-label">
            Mood
          </label>
          <input
            id="analysis-mood"
            type="text"
            className="input analysis-control"
            value={analysis.mood}
            onChange={(e) => onChange({ ...analysis, mood: e.target.value })}
          />
        </div>

        <div className="analysis-field">
          <label htmlFor="analysis-genre" className="analysis-label">
            Genre
          </label>
          <input
            id="analysis-genre"
            type="text"
            className="input analysis-control"
            value={analysis.genre}
            onChange={(e) => onChange({ ...analysis, genre: e.target.value })}
          />
        </div>
      </div>

      {/* Compact 2-column inspector body */}
      <div className="analysis-body-grid">
        <div className="analysis-col">
          <div className="analysis-field">
            <label htmlFor="analysis-summary" className="analysis-label">
              Summary
            </label>
            <textarea
              id="analysis-summary"
              className="textarea analysis-textarea"
              value={analysis.summary}
              onChange={(e) => onChange({ ...analysis, summary: e.target.value })}
            />
          </div>

          <div className="analysis-sub-grid">
            <div className="analysis-field">
              <label htmlFor="analysis-onscreen" className="analysis-label">
                On-screen text
              </label>
              <textarea
                id="analysis-onscreen"
                className="textarea analysis-textarea-sm"
                value={analysis.onScreenText.join('\n')}
                placeholder="One line per item"
                onChange={(e) => handleOnScreenChange(e.target.value)}
              />
            </div>

            <div className="analysis-field">
              <label htmlFor="analysis-audio" className="analysis-label">
                Audio notes
              </label>
              <textarea
                id="analysis-audio"
                className="textarea analysis-textarea-sm"
                value={analysis.audioNotes}
                onChange={(e) => onChange({ ...analysis, audioNotes: e.target.value })}
              />
            </div>
          </div>
        </div>

        <div className="analysis-col analysis-moments-col">
          <div className="field-label-row">
            <span className="analysis-label">Key moments ({analysis.keyMoments.length}/6)</span>
            <button
              type="button"
              className="btn-link analysis-add-btn"
              disabled={analysis.keyMoments.length >= 6}
              onClick={addMoment}
            >
              Add moment
            </button>
          </div>
          <div className="analysis-moments-list">
            {analysis.keyMoments.length === 0 ? (
              <p className="hint">No key moments recorded.</p>
            ) : (
              analysis.keyMoments.map((moment, idx) => (
                <div key={idx} className="moment-row">
                  <input
                    type="text"
                    className="input analysis-time-input"
                    aria-label={`Key moment ${idx + 1} time`}
                    value={moment.time}
                    placeholder="0:00"
                    onChange={(e) => updateMoment(idx, { time: e.target.value })}
                  />
                  <input
                    type="text"
                    className="input analysis-control"
                    aria-label={`Key moment ${idx + 1} note`}
                    value={moment.note}
                    placeholder="What happens"
                    onChange={(e) => updateMoment(idx, { note: e.target.value })}
                  />
                  <button
                    type="button"
                    className="btn btn-sm analysis-remove-btn"
                    aria-label={`Remove key moment ${idx + 1}`}
                    onClick={() => removeMoment(idx)}
                  >
                    ×
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
