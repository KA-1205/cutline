import Link from 'next/link';
import { HeroDemo } from '@/components/HeroDemo';
import { PRODUCT_NAME } from '@/lib/config';

export default function HomePage() {
  return (
    <div className="landing-shell">
      <div className="pegbar" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>

      <nav className="top-nav" aria-label="Primary">
        <Link className="brand" href="/">
          <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
            <rect width="32" height="32" rx="6" fill="#1b1a3b" />
            <path d="M7 22L25 10" stroke="#f5d65a" strokeWidth="5" strokeLinecap="square" />
          </svg>
          <span className="brand-name">{PRODUCT_NAME}</span>
        </Link>
        <div className="nav-actions">
          <a
            className="nav-link"
            href="https://github.com/KA-1205/cutline"
            target="_blank"
            rel="noopener noreferrer"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
            </svg>
            GitHub
          </a>
          <Link className="nav-cta" href="/try">
            Try it yourself
          </Link>
        </div>
      </nav>

      <main>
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
              <Link className="btn btn-primary hero-go" href="/try">
                Try it yourself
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
            <HeroDemo />
          </div>
        </section>
      </main>

      <footer className="site-foot">
        <span>{PRODUCT_NAME}</span>
        <span>Titles, description and hashtags for your next upload.</span>
      </footer>
    </div>
  );
}
