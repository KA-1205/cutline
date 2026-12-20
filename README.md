# Cutline

Cutline turns a short brief, an optional public YouTube channel voice, and/or an optional video clip (MP4/MOV up to 60 s and 100 MB, or a public YouTube link) into ready-to-post YouTube titles, a description, and hashtags, with exact-preview posting to Discord and Telegram.

No accounts, no database, and no persistent storage. Everything lives in request memory or React page state.

## Requirements

- Node.js 20+
- npm

## Setup

```bash
npm install
cp .env.example .env.local
```

Set the environment variables you need in `.env.local` (or Vercel project settings). None may start with `NEXT_PUBLIC_`.

| Variable | Needed when | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | Default config (`gemini-flash`) | Google AI Studio key for video analysis and copy writing |
| `OPENAI_COMPAT_API_KEY` | Optional `openai-compatible-text` role | API key for an OpenAI-compatible copy writer |
| `DISCORD_WEBHOOK_URL` | Discord posting | HTTPS webhook URL (`discord.com` or `discordapp.com`) for the fixed channel |
| `TELEGRAM_BOT_TOKEN` | Telegram posting | Bot token for the fixed chat (paired with `TELEGRAM_CHAT_ID`) |
| `TELEGRAM_CHAT_ID` | Telegram posting | Chat ID for the fixed chat (paired with `TELEGRAM_BOT_TOKEN`) |

## Scripts

- `npm run dev` — start local dev server
- `npm run build` — production Next.js build
- `npm run start` — run production build
- `npm test` — run Vitest unit and route tests
- `npm run typecheck` — run `tsc --noEmit`

## Changing the AI Model

Edit `config/models.ts`:
- `roles.videoAnalyzer` defaults to `'gemini-flash'`.
- `roles.copyWriter` defaults to `'gemini-flash'`, and may be switched to `'openai-compatible-text'` (or another profile backed by an adapter in `lib/models/adapters/`).

## Operational Notes

- **Direct browser upload (SRS R-1):** Because serverless hosts like Vercel limit request bodies (~4.5 MB), video files upload directly from the browser to a one-time, key-free Gemini Files API resumable upload URL created by `POST /api/upload/session`. Verify browser CORS upload in your target deployment environment with a real short MP4 before relying on it in production.
- **Function durations (SRS R-2, PERF-05):** Routes declare `maxDuration`: `90` for `/api/analyze`, `30` for `/api/generate`, and `15` for all other routes. Check your Vercel plan's maximum allowed serverless execution duration (Hobby plans allow less than 90 s).
- **No rate limiting (SRS R-3):** By design, anyone with the deployed link can invoke the configured model quota and post to the configured Discord/Telegram destinations.
- **Product name:** Defined once as `PRODUCT_NAME` in `lib/config.ts`.
