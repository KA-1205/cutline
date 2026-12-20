import Link from 'next/link';
import { CutlineApp } from '@/components/CutlineApp';
import { modelConfig } from '@/config/models';
import { computeCapabilities, PRODUCT_NAME } from '@/lib/config';

export const dynamic = 'force-dynamic';

export default function TryPage() {
  const initialCapabilities = computeCapabilities(modelConfig, process.env);

  return (
    <div className="try-shell">
      <header className="try-topbar">
        <div className="try-brand-row">
          <Link className="brand" href="/">
            <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
              <rect width="32" height="32" rx="6" fill="#1b1a3b" />
              <path d="M7 22L25 10" stroke="#f5d65a" strokeWidth="5" strokeLinecap="square" />
            </svg>
            <span className="brand-name">{PRODUCT_NAME}</span>
          </Link>
          <span className="brand-sep" aria-hidden="true">
            /
          </span>
          <h1 className="try-topbar-title">Make your release copy</h1>
        </div>
        <Link className="nav-back" href="/">
          Back to home
        </Link>
      </header>

      <CutlineApp initialCapabilities={initialCapabilities} showHeader={false} />
    </div>
  );
}
