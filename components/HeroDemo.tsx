'use client';

import { useEffect, useState } from 'react';
import { PRODUCT_NAME } from '@/lib/config';

const DEMO = {
  topic: 'A slow synthwave track about a coastal lighthouse at dusk with warm analog synths.',
  titles: [
    'Coastal Dusk | Slow Synthwave Original',
    'Warm Analog Synths by the Lighthouse',
    'Last Light on the Coast (Synthwave)',
    'Slow Synthwave for Late Evening Drives',
    'The Lighthouse Session // Analog Track',
  ],
  tags: ['#synthwave', '#analog', '#retrowave', '#chillwave', '#ambient'],
};

type DemoPhase = 'typing' | 'picking' | 'loading' | 'done';

export function HeroDemo() {
  const [typed, setTyped] = useState('');
  const [phase, setPhase] = useState<DemoPhase>('typing');
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const reduce =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setTyped(DEMO.topic);
      setPhase('done');
      setShown(DEMO.titles.length);
      return;
    }

    let cancelled = false;
    const timeouts: ReturnType<typeof setTimeout>[] = [];
    const intervals: ReturnType<typeof setInterval>[] = [];

    const later = (fn: () => void, ms: number) => {
      timeouts.push(
        setTimeout(() => {
          if (!cancelled) fn();
        }, ms),
      );
    };

    const run = () => {
      if (cancelled) return;
      setTyped('');
      setPhase('typing');
      setShown(0);
      let i = 0;

      const typeId = setInterval(() => {
        if (cancelled) {
          clearInterval(typeId);
          return;
        }
        i += 2;
        setTyped(DEMO.topic.slice(0, i));
        if (i >= DEMO.topic.length) {
          clearInterval(typeId);
          later(() => setPhase('picking'), 350);
          later(() => setPhase('loading'), 950);
          later(() => {
            setPhase('done');
            setShown(1);
          }, 1700);
          later(() => setShown(2), 1980);
          later(() => setShown(3), 2260);
          later(() => setShown(4), 2540);
          later(() => setShown(5), 2820);
          later(run, 6800);
        }
      }, 28);
      intervals.push(typeId);
    };

    run();
    return () => {
      cancelled = true;
      timeouts.forEach(clearTimeout);
      intervals.forEach(clearInterval);
    };
  }, []);

  return (
    <div className="demo" role="img" aria-label={`Demo of ${PRODUCT_NAME} generating release copy`}>
      <div className="demo-bar">
        <span className="demo-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="demo-bar-title">{PRODUCT_NAME}</span>
        <span className="demo-pill">demo</span>
      </div>
      <div className="demo-body">
        <div className="demo-left">
          <p className="demo-label">Brief</p>
          <div className="demo-modes">
            <span className="on">Song</span>
            <span>Short film</span>
            <span>Lyric video</span>
            <span>AMV</span>
          </div>
          <p className="demo-label">What is it about?</p>
          <div className="demo-input">
            {typed}
            <span className={`demo-caret${phase === 'typing' ? ' live' : ''}`} aria-hidden="true">
              |
            </span>
          </div>
          <div
            className={`demo-go${phase === 'picking' ? ' pressed' : ''}${phase === 'loading' ? ' loading' : ''}`}
          >
            {phase === 'loading' ? 'Writing…' : 'Generate'}
          </div>
        </div>
        <div className="demo-right">
          <p className="demo-label">Titles</p>
          <ul className="demo-titles">
            {DEMO.titles.map((title, idx) => (
              <li key={title} className={idx < shown ? 'show' : ''}>
                <span className="demo-n">{idx + 1}.</span>
                <span className="demo-t">{title}</span>
              </li>
            ))}
            {phase === 'loading' ? (
              <li className="demo-placeholder">writing in your channel&apos;s voice…</li>
            ) : null}
          </ul>
          <div className={`demo-tags${shown >= 5 ? ' show' : ''}`}>
            {DEMO.tags.map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
