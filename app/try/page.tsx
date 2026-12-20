import Link from 'next/link';
import { CutlineApp } from '@/components/CutlineApp';
import { modelConfig } from '@/config/models';
import { computeCapabilities, PRODUCT_NAME } from '@/lib/config';
import { getPresetById } from '@/lib/presets';

export const dynamic = 'force-dynamic';

interface TryPageProps {
  searchParams: Promise<{ preset?: string | string[] }>;
}

export default async function TryPage({ searchParams }: TryPageProps) {
  const params = await searchParams;
  const preset = getPresetById(params.preset);
  const initialCapabilities = computeCapabilities(modelConfig, process.env);

  return (
    <div className="try-shell">
      <header className="try-topbar">
        <div className="try-brand-row">
          <Link className="brand" href="/">
            <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
              <rect width="32" height="32" rx="6" fill="#111116" />
              <path d="M7 22L25 10" stroke="#e8823a" strokeWidth="5" strokeLinecap="square" />
            </svg>
            <span className="brand-name">{PRODUCT_NAME}</span>
          </Link>
          <span className="brand-sep" aria-hidden="true">
            /
          </span>
          <h1 className="try-topbar-title">Studio release desk</h1>
        </div>
        <div className="try-topbar-actions">
          <Link className="nav-back" href="/">
            Back to home
          </Link>
        </div>
      </header>

      <CutlineApp
        initialCapabilities={initialCapabilities}
        initialPreset={
          preset
            ? {
                contentType: preset.contentType,
                brief: preset.brief,
                channelHandle: preset.prefillChannelHandle,
                videoLink: preset.videoLink,
              }
            : null
        }
        showHeader={false}
      />
    </div>
  );
}
