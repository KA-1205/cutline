'use client';

import Link from 'next/link';
import { useState } from 'react';
import { PRODUCT_NAME } from '@/lib/config';
import {
  countChars,
  getTitleFitStatus,
  TITLE_DEFAULT_CAP,
  TITLE_MOBILE_SOFT_LIMIT,
  truncateChars,
} from '@/lib/limits';
import { DEFAULT_PRESET, STUDIO_PRESETS, type PresetId } from '@/lib/presets';

export function HeroDemo() {
  const [activePresetId, setActivePresetId] = useState<PresetId>('lyric-video');
  const [selectedTitleIndex, setSelectedTitleIndex] = useState(0);

  const preset =
    STUDIO_PRESETS.find((item) => item.id === activePresetId) ?? DEFAULT_PRESET;
  const selectedTitle = preset.titles[selectedTitleIndex] ?? preset.titles[0] ?? '';
  const selectedLen = countChars(selectedTitle);
  const mobileTitle =
    selectedLen > TITLE_MOBILE_SOFT_LIMIT
      ? `${truncateChars(selectedTitle, TITLE_MOBILE_SOFT_LIMIT).trimEnd()}…`
      : selectedTitle;
  const mobileStatus = getTitleFitStatus(selectedLen, TITLE_DEFAULT_CAP);

  const handleSelectPreset = (id: PresetId) => {
    setActivePresetId(id);
    setSelectedTitleIndex(0);
  };

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">{PRODUCT_NAME}</p>
          <h1 className="hero-title">
            <span className="line">One idea.</span>
            <span className="line">A ready-to-post release.</span>
          </h1>
          <p className="lede">
            Describe a song, short film, lyric video, or AMV — or drop a clip. Get five YouTube
            titles, a description, and hashtags written in your channel&apos;s voice.
          </p>
          <div className="hero-actions">
            <Link className="btn btn-primary hero-go" href={`/try?preset=${preset.id}`}>
              Open in Studio
            </Link>
            <p className="hero-note">Reads your channel&apos;s real titles. No signup.</p>
          </div>
          <ul className="proof" aria-label="What you get">
            <li>
              <strong>5</strong> title options
            </li>
            <li>
              <strong>1</strong> ready description
            </li>
            <li>
              <strong>8–12</strong> smart hashtags
            </li>
          </ul>
        </div>

        <div className="hero-visual">
          <div
            className="studio-demo"
            aria-label={`Interactive sample preview of ${PRODUCT_NAME}`}
          >
            <div className="demo-bar">
              <span className="demo-bar-title">{PRODUCT_NAME} Release Desk</span>
              <span className="demo-sample-pill">Sample output</span>
              <Link className="demo-handoff" href={`/try?preset=${preset.id}`}>
                Open in Studio
              </Link>
            </div>

            <div className="demo-presets" role="group" aria-label="Choose a sample release">
              <span className="demo-presets-label">Preset</span>
              {STUDIO_PRESETS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="demo-preset-btn"
                  aria-pressed={item.id === preset.id}
                  onClick={() => handleSelectPreset(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="demo-body">
              <div className="demo-left">
                <div>
                  <div className="demo-label-row" style={{ marginBottom: 6 }}>
                    <p className="demo-label">Brief</p>
                    <span className="counter">
                      {countChars(preset.brief)}/1500
                    </span>
                  </div>
                  <div className="demo-brief-box">{preset.brief}</div>
                </div>

                <div>
                  <p className="demo-label" style={{ marginBottom: 6 }}>
                    Sample channel voice
                  </p>
                  <div className="demo-voice-box">
                    <span className="demo-voice-handle">
                      {preset.channelName} · {preset.channelHandle}
                    </span>
                    <p className="demo-voice-note">{preset.voicePattern}</p>
                    <ul className="demo-voice-samples">
                      {preset.voiceTitles.map((sample) => (
                        <li key={sample}>{sample}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              <div className="demo-right">
                <div>
                  <div className="demo-label-row" style={{ marginBottom: 8 }}>
                    <p className="demo-label">Titles (click to preview)</p>
                    <span className="counter">Aim ~60 · max {TITLE_DEFAULT_CAP}</span>
                  </div>
                  <ul className="demo-titles">
                    {preset.titles.map((title, idx) => {
                      const len = countChars(title);
                      const status = getTitleFitStatus(len, TITLE_DEFAULT_CAP);
                      return (
                        <li key={title}>
                          <button
                            type="button"
                            className="demo-title-btn"
                            aria-pressed={idx === selectedTitleIndex}
                            onClick={() => setSelectedTitleIndex(idx)}
                          >
                            <span className="demo-n">{idx + 1}.</span>
                            <span className="demo-t">{title}</span>
                            <span
                              className={`demo-len ${
                                status === 'fits' ? 'is-fits' : 'is-may-trim'
                              }`}
                            >
                              {len}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <div>
                  <p className="demo-label" style={{ marginBottom: 7 }}>
                    Hashtags (first 3 show above title)
                  </p>
                  <div className="demo-tags">
                    {preset.hashtags.map((tag, idx) => (
                      <span key={tag} className={idx < 3 ? 'is-primary' : undefined}>
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="demo-preview-col">
                <div className="demo-label-row" style={{ marginBottom: 6 }}>
                  <p className="demo-label">Mobile feed preview</p>
                  <span
                    className={`demo-len ${
                      mobileStatus === 'fits' ? 'is-fits' : 'is-may-trim'
                    }`}
                  >
                    {mobileStatus === 'fits' ? 'Fits ~60' : 'May trim ~60'}
                  </span>
                </div>
                <div className="mobile-feed-card">
                  <div className="mobile-feed-chrome">
                    <span>Phone feed preview</span>
                    <span>About {TITLE_MOBILE_SOFT_LIMIT} chars</span>
                  </div>
                  <div className="mobile-feed-thumb" aria-hidden="true">
                    <span className="mobile-feed-tag">{preset.label}</span>
                    <span className="mobile-feed-duration">{preset.durationLabel}</span>
                  </div>
                  <div className="mobile-feed-meta">
                    <p className="mobile-feed-title">{mobileTitle}</p>
                    <p className="mobile-feed-channel">
                      {preset.channelName} · Sample upload
                    </p>
                    {preset.videoLink ? (
                      <p className="demo-video-link">{preset.videoLink}</p>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="proof-section" aria-labelledby="proof-heading">
        <div className="proof-section-head">
          <div>
            <p className="eyebrow" style={{ marginBottom: 6 }}>
              Raw brief vs. structured output
            </p>
            <h2 id="proof-heading" className="proof-section-title">
              From rough notes to a full release kit
            </h2>
          </div>
          <span className="demo-sample-pill">Sample: {preset.label}</span>
        </div>

        <div className="proof-compare-grid">
          <article className="proof-card is-raw">
            <div className="proof-card-head">
              <h3 className="proof-card-title">Raw creator input</h3>
              <span className="counter">Unstructured brief</span>
            </div>
            <p className="proof-raw-quote">&ldquo;{preset.brief}&rdquo;</p>
            <div className="proof-generic-box">
              <p className="demo-label">Without channel voice</p>
              <p className="proof-generic-text">{preset.genericTitle}</p>
            </div>
          </article>

          <article className="proof-card">
            <div className="proof-card-head">
              <h3 className="proof-card-title">{PRODUCT_NAME} sample output</h3>
              <span className="counter counter-ok">
                {countChars(preset.description)} chars · {preset.hashtags.length} tags
              </span>
            </div>
            <div className="proof-output-list">
              <div>
                <p className="demo-label" style={{ marginBottom: 5 }}>
                  Selected title hook
                </p>
                <p className="title-text">{selectedTitle}</p>
              </div>
              <div>
                <p className="demo-label" style={{ marginBottom: 5 }}>
                  Pacing-aware description (600–1200 target)
                </p>
                <p className="proof-desc">{preset.description}</p>
              </div>
              <div>
                <p className="demo-label" style={{ marginBottom: 6 }}>
                  Curated hashtags
                </p>
                <div className="demo-tags">
                  {preset.hashtags.map((tag, idx) => (
                    <span key={tag} className={idx < 3 ? 'is-primary' : undefined}>
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </article>
        </div>
      </section>
    </>
  );
}
