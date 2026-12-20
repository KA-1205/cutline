'use client';

import type { ReactNode } from 'react';
import {
  countChars,
  DESCRIPTION_MAX,
  DESCRIPTION_MIN,
  getTitleFitStatus,
  TITLE_MOBILE_SOFT_LIMIT,
} from '@/lib/limits';
import type { CopyKit, Section } from '@/lib/schemas';

// R4 Titles, R5 Description, R6 Hashtags, plus UX-06 skeletons (Section 3.1.1, FR-LIM, FR-EDT)

interface CopyPanelsProps {
  kit: CopyKit;
  titleCap: number;
  titleAim: number;
  selectedTitleIndex: number;
  onSelectTitle: (index: number) => void;
  hasVoice: boolean;
  genericTitles: string[] | null;
  comparingLoading: boolean;
  onCompare: () => void;
  onHideCompare: () => void;
  previous: Partial<CopyKit>;
  onUndo: (section: Section) => void;
  onRegenerate: (section: Section) => void;
  regeneratingSection: Section | null;
  busy: boolean;
  sectionNotices: Partial<Record<Section, string[]>>;
  sectionErrors: Partial<Record<Section, string>>;
  onCopy: (text: string) => void;
  postSlot?: ReactNode;
}

export function CopySkeletons() {
  return (
    <div className="results-bento">
      <section className="panel" aria-label="Loading titles">
        <div className="panel-header">
          <h2 className="panel-title">Titles</h2>
        </div>
        <div className="skeleton-line is-tall" />
        <div className="skeleton-line is-tall" />
        <div className="skeleton-line is-tall" />
        <div className="skeleton-line is-tall" />
        <div className="skeleton-line is-tall" />
      </section>
      <section className="panel" aria-label="Loading description">
        <div className="panel-header">
          <h2 className="panel-title">Description</h2>
        </div>
        <div className="skeleton-line" />
        <div className="skeleton-line" />
        <div className="skeleton-line" />
        <div className="skeleton-line is-short" />
      </section>
      <section className="panel" aria-label="Loading hashtags">
        <div className="panel-header">
          <h2 className="panel-title">Hashtags</h2>
        </div>
        <div className="skeleton-line is-short" />
      </section>
    </div>
  );
}

export function CopyPanels({
  kit,
  titleCap,
  titleAim,
  selectedTitleIndex,
  onSelectTitle,
  hasVoice,
  genericTitles,
  comparingLoading,
  onCompare,
  onHideCompare,
  previous,
  onUndo,
  onRegenerate,
  regeneratingSection,
  busy,
  sectionNotices,
  sectionErrors,
  onCopy,
  postSlot,
}: CopyPanelsProps) {
  const descriptionLength = countChars(kit.description);
  const descShort = descriptionLength < DESCRIPTION_MIN;
  const descOver = descriptionLength > DESCRIPTION_MAX;

  const isDisabled = busy || regeneratingSection !== null;

  return (
    <div className="results-bento">
      {/* R4: Titles */}
      <section className="panel bento-panel titles-panel" aria-labelledby="titles-heading">
        <div className="panel-header">
          <div className="panel-title-group">
            <h2 id="titles-heading" className="panel-title">
              Titles
            </h2>
            <span className="panel-meta">
              Aim ~{titleAim} · max {titleCap}
            </span>
          </div>
          <div className="title-ruler-legend" aria-hidden="true">
            <span className="legend-chip">
              <span className="legend-swatch is-ok" />
              Fits ~{TITLE_MOBILE_SOFT_LIMIT}
            </span>
            {titleCap > TITLE_MOBILE_SOFT_LIMIT ? (
              <span className="legend-chip">
                <span className="legend-swatch is-tick" />
                About {TITLE_MOBILE_SOFT_LIMIT} fold
              </span>
            ) : null}
            <span className="legend-chip">
              <span className="legend-swatch is-amber" />
              May trim
            </span>
          </div>
        </div>

        <ul className="title-list bento-scroll">
          {kit.titles.map((title, idx) => {
            const len = countChars(title);
            const fit = getTitleFitStatus(len, titleCap);
            const selected = idx === selectedTitleIndex;
            const fillPct = Math.min(100, (len / Math.max(1, titleCap)) * 100);
            const showFoldTick = titleCap > TITLE_MOBILE_SOFT_LIMIT;
            const foldPct = Math.min(100, (TITLE_MOBILE_SOFT_LIMIT / Math.max(1, titleCap)) * 100);
            const barTone =
              fit === 'over' ? 'is-danger' : fit === 'may-trim' ? 'is-amber' : 'is-ok';
            const fitLabel =
              fit === 'over'
                ? 'Over cap'
                : fit === 'may-trim'
                  ? `May trim after ~${TITLE_MOBILE_SOFT_LIMIT}`
                  : `Fits mobile (~${TITLE_MOBILE_SOFT_LIMIT})`;

            return (
              <li
                key={idx}
                className={`title-row${selected ? ' is-selected' : ''}`}
              >
                <input
                  type="radio"
                  name="selected-title"
                  className="title-radio"
                  data-testid={`use-title-${idx + 1}`}
                  aria-label={`Use this title ${idx + 1}`}
                  checked={selected}
                  onChange={() => onSelectTitle(idx)}
                />
                <div className="title-content">
                  <p className="title-text">{title}</p>
                  <div className="title-ruler-wrap">
                    <div
                      className="meter-track"
                      aria-hidden="true"
                      title={`Mobile feeds often trim near ${TITLE_MOBILE_SOFT_LIMIT} characters; hard cap is ${titleCap}.`}
                    >
                      <div
                        className={`meter-fill ${barTone}`}
                        style={{ width: `${fillPct}%` }}
                      />
                      {showFoldTick ? (
                        <span
                          className="meter-fold-tick"
                          style={{ left: `${foldPct}%` }}
                        />
                      ) : null}
                    </div>
                    <div className="title-meter-line">
                      <span className={`fit-badge is-${fit}`}>
                        {fitLabel}
                      </span>
                      <span className="title-count-group">
                        {len}/{titleCap}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onCopy(title)}
                >
                  Copy
                </button>
              </li>
            );
          })}
        </ul>

        {genericTitles ? (
          <div className="compare-grid" aria-label="Title comparison">
            <div>
              <h3 className="compare-col-title">Channel voice titles</h3>
              {kit.titles.map((t, idx) => (
                <div key={idx} className="compare-card">
                  <p className="title-text">{t}</p>
                  <div className="compare-card-head">
                    <span className="counter">
                      {countChars(t)}/{titleCap}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onCopy(t)}
                    >
                      Copy
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div>
              <h3 className="compare-col-title">Generic titles (aim 60 / max 85)</h3>
              {genericTitles.map((t, idx) => (
                <div key={idx} className="compare-card">
                  <p className="title-text">{t}</p>
                  <div className="compare-card-head">
                    <span className="counter">{countChars(t)}/85</span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onCopy(t)}
                    >
                      Copy
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {(sectionNotices.titles ?? []).map((msg, idx) => (
          <p key={idx} className="inline-notice">
            {msg}
          </p>
        ))}
        {sectionErrors.titles ? (
          <p className="inline-error" role="alert" style={{ marginTop: 8 }}>
            {sectionErrors.titles}
          </p>
        ) : null}

        <div className="toolbar">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onCopy(kit.titles.join('\n'))}
          >
            Copy all
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={isDisabled}
            onClick={() => onRegenerate('titles')}
          >
            {regeneratingSection === 'titles' ? 'Regenerating…' : 'Regenerate'}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={!previous.titles || isDisabled}
            onClick={() => onUndo('titles')}
          >
            Undo
          </button>
          {hasVoice ? (
            genericTitles ? (
              <button
                type="button"
                className="btn btn-sm"
                onClick={onHideCompare}
              >
                Hide comparison
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-sm"
                data-testid="compare"
                disabled={isDisabled || comparingLoading}
                onClick={onCompare}
              >
                {comparingLoading ? 'Loading…' : 'Compare with generic titles'}
              </button>
            )
          ) : null}
        </div>
      </section>

      {/* R5: Description */}
      <section className="panel bento-panel" aria-labelledby="description-heading">
        <div className="panel-header">
          <h2 id="description-heading" className="panel-title">
            Description
          </h2>
          <span
            className={`panel-meta${
              descOver ? ' counter-danger' : descShort ? ' counter-amber' : ' counter-ok'
            }`}
          >
            {descriptionLength}/{DESCRIPTION_MAX}
            {descShort ? ' · Short of 600' : ''}
          </span>
        </div>

        <p className="description-box bento-scroll">{kit.description}</p>

        {(sectionNotices.description ?? []).map((msg, idx) => (
          <p key={idx} className="inline-notice">
            {msg}
          </p>
        ))}
        {sectionErrors.description ? (
          <p className="inline-error" role="alert" style={{ marginTop: 8 }}>
            {sectionErrors.description}
          </p>
        ) : null}

        <div className="toolbar">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onCopy(kit.description)}
          >
            Copy
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={isDisabled}
            onClick={() => onRegenerate('description')}
          >
            {regeneratingSection === 'description' ? 'Regenerating…' : 'Regenerate'}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={!previous.description || isDisabled}
            onClick={() => onUndo('description')}
          >
            Undo
          </button>
        </div>
      </section>

      {/* R6: Hashtags */}
      <section className="panel bento-panel" aria-labelledby="hashtags-heading">
        <div className="panel-header">
          <h2 id="hashtags-heading" className="panel-title">
            Hashtags
          </h2>
          <span className="panel-meta">{kit.hashtags.length} tags</span>
        </div>

        <div className="bento-scroll">
          <div className="chip-group">
            {kit.hashtags.map((tag, idx) => (
              <span
                key={tag}
                className={`hashtag-chip${idx < 3 ? ' is-primary' : ''}`}
              >
                {tag}
              </span>
            ))}
          </div>
          <p className="hint" style={{ marginTop: 8 }}>
            The first three show above the title on YouTube.
          </p>
        </div>

        {(sectionNotices.hashtags ?? []).map((msg, idx) => (
          <p key={idx} className="inline-notice">
            {msg}
          </p>
        ))}
        {sectionErrors.hashtags ? (
          <p className="inline-error" role="alert" style={{ marginTop: 8 }}>
            {sectionErrors.hashtags}
          </p>
        ) : null}

        <div className="toolbar">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onCopy(kit.hashtags.join(' '))}
          >
            Copy all
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={isDisabled}
            onClick={() => onRegenerate('hashtags')}
          >
            {regeneratingSection === 'hashtags' ? 'Regenerating…' : 'Regenerate'}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={!previous.hashtags || isDisabled}
            onClick={() => onUndo('hashtags')}
          >
            Undo
          </button>
        </div>
      </section>

      {postSlot}
    </div>
  );
}
