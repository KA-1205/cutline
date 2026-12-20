'use client';

import { CLIENT_MESSAGES, formatErrorMessage } from '@/lib/errors';
import { limitStatus } from '@/lib/limits';
import type { CapabilitiesResponse, Destination } from '@/lib/schemas';
import { parseVideoLink } from '@/lib/youtube';

// R7: Panel "Post it" (Section 3.1.1, FR-PST-01..08, FR-LIM-04)

export type DestinationStatus = {
  kind: 'ok' | 'error';
  message: string;
};

interface PostPanelProps {
  postLink: string;
  onPostLinkChange: (next: string) => void;
  capabilities: CapabilitiesResponse;
  selectedDestinations: Record<Destination, boolean>;
  onToggleDestination: (dest: Destination) => void;
  previewText: string;
  onPreviewChange: (next: string) => void;
  previewEdited: boolean;
  onResetPreview: () => void;
  posting: boolean;
  onPost: () => void;
  postStatuses: Partial<Record<Destination, DestinationStatus>>;
  postError: string | null;
}

export function PostPanel({
  postLink,
  onPostLinkChange,
  capabilities,
  selectedDestinations,
  onToggleDestination,
  previewText,
  onPreviewChange,
  previewEdited,
  onResetPreview,
  posting,
  onPost,
  postStatuses,
  postError,
}: PostPanelProps) {
  const limits = limitStatus(previewText);
  const tickedDiscord = capabilities.discord && selectedDestinations.discord;
  const tickedTelegram = capabilities.telegram && selectedDestinations.telegram;
  const anyTicked = tickedDiscord || tickedTelegram;

  const trimmedLink = postLink.trim();
  const normalizedLink = trimmedLink ? parseVideoLink(trimmedLink) : null;
  const linkValid = Boolean(normalizedLink);
  const previewContainsLink =
    Boolean(normalizedLink && previewText.includes(normalizedLink)) ||
    Boolean(trimmedLink && previewText.includes(trimmedLink));

  let disabledReason: string | null = null;
  if (!anyTicked) {
    disabledReason = 'Select at least one destination.';
  } else if (!trimmedLink) {
    disabledReason = CLIENT_MESSAGES.noLinkInPreview;
  } else if (!linkValid) {
    disabledReason = formatErrorMessage('LINK_INVALID');
  } else if (!previewContainsLink) {
    disabledReason = CLIENT_MESSAGES.noLinkInPreview;
  } else if (tickedDiscord && !limits.discord.ok) {
    disabledReason = CLIENT_MESSAGES.tooLongForDestination('Discord', limits.discord.overBy);
  } else if (tickedTelegram && !limits.telegram.ok) {
    disabledReason = CLIENT_MESSAGES.tooLongForDestination('Telegram', limits.telegram.overBy);
  }

  const postDisabled = posting || disabledReason !== null;

  return (
    <section className="panel bento-panel post-panel" aria-labelledby="post-heading">
      <div className="panel-header">
        <h2 id="post-heading" className="panel-title">
          Post it
        </h2>
        <div className="dest-row">
          <label className={`checkbox-label${capabilities.discord ? '' : ' is-disabled'}`}>
            <input
              type="checkbox"
              data-testid="dest-discord"
              disabled={!capabilities.discord}
              checked={tickedDiscord}
              onChange={() => onToggleDestination('discord')}
            />
            <span>Discord{capabilities.discord ? '' : ' — Not set up'}</span>
          </label>
          <label className={`checkbox-label${capabilities.telegram ? '' : ' is-disabled'}`}>
            <input
              type="checkbox"
              data-testid="dest-telegram"
              disabled={!capabilities.telegram}
              checked={tickedTelegram}
              onChange={() => onToggleDestination('telegram')}
            />
            <span>Telegram{capabilities.telegram ? '' : ' — Not set up'}</span>
          </label>
        </div>
      </div>

      <div className="field-group post-link-group">
        <label htmlFor="post-link-input" className="field-label">
          Video link
        </label>
        <input
          id="post-link-input"
          data-testid="post-link"
          type="url"
          className="input"
          value={postLink}
          placeholder="https://youtube.com/watch?v=…"
          onChange={(e) => onPostLinkChange(e.target.value)}
        />
      </div>

      <div className="field-group post-preview-group">
        <div className="preview-header">
          <label htmlFor="preview-textarea" className="field-label">
            Message preview
          </label>
          <div className="preview-counters">
            <span className={limits.length <= 1500 ? 'counter-ok' : 'counter-danger'}>
              {limits.length}/1500
            </span>
          </div>
        </div>
        <textarea
          id="preview-textarea"
          data-testid="preview"
          className="textarea textarea-preview"
          value={previewText}
          onChange={(e) => onPreviewChange(e.target.value)}
        />
      </div>

      <div className="post-footer">
        <div className="actions-row post-actions">
          <button
            type="button"
            className="btn btn-sm"
            data-testid="reset-preview"
            disabled={!previewEdited}
            onClick={onResetPreview}
          >
            Reset to generated
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            data-testid="post"
            disabled={postDisabled}
            onClick={onPost}
          >
            {posting ? 'Posting…' : 'Post'}
          </button>
          {disabledReason ? <span className="hint post-reason">{disabledReason}</span> : null}
        </div>

        {postError ? (
          <p className="inline-error" role="alert" style={{ marginTop: 6 }}>
            {postError}
          </p>
        ) : null}

        {postStatuses.discord || postStatuses.telegram ? (
          <div className="post-statuses">
            {postStatuses.discord ? (
              <p
                className={postStatuses.discord.kind === 'error' ? 'inline-error' : 'status-line'}
                role={postStatuses.discord.kind === 'error' ? 'alert' : 'status'}
              >
                {postStatuses.discord.message}
              </p>
            ) : null}
            {postStatuses.telegram ? (
              <p
                className={postStatuses.telegram.kind === 'error' ? 'inline-error' : 'status-line'}
                role={postStatuses.telegram.kind === 'error' ? 'alert' : 'status'}
              >
                {postStatuses.telegram.message}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
