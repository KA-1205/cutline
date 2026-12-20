<div align="center">

<img src="app/icon.svg" alt="Cutline logo" width="72" height="72" />

# Cutline

**Titles, description and hashtags for your next upload.**

Write YouTube release copy from a brief, a channel's voice, or a video clip.<br />
Post the exact result to Discord and Telegram.<br />
Runs on Gemini out of the box. Bring your own model through one config file.

[![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Gemini](https://img.shields.io/badge/Gemini-API-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![Bring your own model](https://img.shields.io/badge/Models-bring%20your%20own-F5D65A?style=for-the-badge&labelColor=1B1A3B)](#changing-the-ai-model)
[![Vitest](https://img.shields.io/badge/Vitest-tested-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)](https://vitest.dev/)

[Live demo](https://cutline-ka1205.vercel.app/) · [Demo video](https://youtu.be/JHqR98-smS8) · [Features](#features) · [Quick start](#quick-start) · [Configuration](#configuration) · [API](#api) · [Deployment](#deployment) · [Docs](#docs)

</div>

<p align="center"><img src="docs/demo.gif" alt="Cutline demo: brief, channel voice and video in, titles, description and hashtags out, then posted" width="820" /></p>

> **About the demo video.** [Watch the demo](https://youtu.be/JHqR98-smS8) to see the main flow: brief, channel voice, video, generate, compare, then a post that lands in both Discord and Telegram. Everything Cutline does, including what the video skips, is documented in the [feature reference](#feature-reference) below.

---

## Table of contents

- [Overview](#overview)
- [Features](#features)
- [Feature reference](#feature-reference)
- [How it works](#how-it-works)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Changing the AI model](#changing-the-ai-model)
- [API](#api)
- [Project structure](#project-structure)
- [Security](#security)
- [Deployment](#deployment)
- [Testing](#testing)
- [Limitations](#limitations)
- [Docs](#docs)

## Overview

Every release needs the same three pieces of text. Cutline writes them from a short brief, a channel's existing titles, a video clip, or any mix of the three, then checks them against YouTube's limits before you see them.

| You provide | You get |
| --- | --- |
| A brief (up to 1,500 characters) and a content type: song, short film, lyric video or AMV | Five titles, each with a different angle |
| Optional: a public YouTube channel | A description of 600 to 1,200 characters |
| Optional: an MP4 or MOV (up to 60 s and 100 MB) or a public YouTube link | 8 to 12 hashtags, strongest three first |

There are no accounts and no database. Everything lives in request memory or React state, so a refresh clears the page.

## Features

<table>
<tr>
<td width="50%" valign="top">

**Channel voice**

Paste a `@handle`, channel URL or channel ID. Cutline reads the 12 most recent titles from the public Atom feed and copies their casing, punctuation, length and use of emoji or brackets. The title cap follows the channel's longest title, clamped between 30 and 85 characters.

</td>
<td width="50%" valign="top">

**Video understanding**

Upload a clip or paste a public YouTube link. The video model (Gemini by default) watches the first 60 seconds and returns a summary, mood, genre, key moments, on-screen text and audio notes.

</td>
</tr>
<tr>
<td valign="top">

**Editable analysis**

If the model misread something, fix the field and press Update copy. All three sections are rewritten from your version. Editing alone never calls the model.

</td>
<td valign="top">

**Validation**

Titles over the cap are dropped and never reach the page. Descriptions with placeholders or URLs get one retry. Hashtags are normalised and de-duplicated.

</td>
</tr>
<tr>
<td valign="top">

**Limit meters**

Live counts for every title, the description, the hashtags, and the Discord (2,000) and Telegram (4,096) message limits. Lengths count Unicode code points.

</td>
<td valign="top">

**Section tools**

Copy, Regenerate and a one-level Undo on each section. Compare with generic titles shows what the channel voice changed.

</td>
</tr>
<tr>
<td valign="top">

**Exact-preview posting**

The text in the editable preview is the text that gets sent to Discord and Telegram.

</td>
<td valign="top">

**Bring your own model**

Gemini is the default, not a requirement. Any OpenAI-compatible model can write the copy, and a new provider is one small adapter file plus a config line.

</td>
</tr>
</table>

## Feature reference

The list below covers every behaviour, including the ones the demo video skips. Requirement IDs (for example FR-VID-02) point to the [spec](./docs/Cutline%20Software%20Requirements%20Specification.md).

### Inputs

- **Content type.** Pick Auto-detect (default), Song, Short film, Lyric video or AMV. With Auto-detect, Gemini decides from the video or brief, and you can still override it before generating.
- **Brief.** Up to 1,500 characters with a live counter. Whitespace-only text counts as empty.
- **Try a sample.** Loads the sample Lyric video release in one click: type, brief, `@alanwalkermusic` in the channel field, and the sample YouTube Short link (when YouTube links are enabled).
- **Generate rules.** Generate is enabled when there is a brief or a valid video, and nothing is already running. A channel alone cannot generate, because a channel only supplies style.
- **Validation.** Each field is checked on blur and on Generate. The message appears beside the field and your typed value stays.

### Channel voice

- **Accepted channel formats.** A handle with or without `@`, a `youtube.com/@handle` URL, a `youtube.com/channel/UC...` URL, or a raw `UC` channel ID.
- **Reading.** Read channel (or Enter in the field) fetches the channel page and its public Atom feed, then takes up to 12 recent titles, newest first. Nothing is cached.
- **What gets matched.** Casing, punctuation, length, and use of emoji, brackets and symbols, but only where the channel's own titles use them.
- **Title cap.** With a voice, the cap is the channel's longest recent title, clamped between 30 and 85 characters. Without one, titles aim for 60 and never pass 85. Lengths count Unicode code points.
- **Fewer than 3 titles.** The voice is not applied. A notice says so and Cutline writes without a voice.
- **Read failures.** The page shows a warning, clears the voice and still lets you generate.
- **Removing the voice.** Remove voice clears it, and so does editing the channel text. If the field has text but no voice has been read, Generate reads the channel first.

### Video

- **Upload.** MP4 or MOV, at most 100 MB and 60 seconds. The page checks the length before uploading. If it cannot read the length, it uploads anyway and tells you only the first 60 seconds are analysed.
- **YouTube link.** Accepts `watch?v=`, `youtube.com`, `m.youtube.com`, `youtu.be` and `/shorts/` links, and normalises them to one form. Private, unlisted, removed and age-restricted videos return a clear error.
- **One source at a time.** Choosing an upload clears the link, and the reverse.
- **What the model analyses.** Only the first 60 seconds. It never identifies real people from faces or voices, never quotes lyrics it hears (it gives the gist), and copies on-screen text exactly as shown.
- **Upload path.** The browser sends the file straight to Gemini through a one-time upload URL. The server then waits for the file to become ready, analyses it, and asks Gemini to delete it. Nothing is stored by Cutline.
- **Progress and cancel.** A stepper shows upload percentage, analysing and writing. Cancel aborts every request in flight and keeps all your inputs.
- **After analysis.** Copy generation starts automatically, with no extra click.

### Video analysis panel

Shows the detected type, mood, genre, a summary of up to 400 characters, up to 6 timed key moments (0:00 to 1:00), up to 10 pieces of on-screen text, and audio notes. Every field is editable. Editing never calls the model. Update copy rewrites all three sections from your edited version, and Update brief copies the video summary into your brief.

### What gets written

- **Titles.** Exactly five, each with a different angle. Titles over the cap are dropped, and so are titles that match a channel title exactly. If fewer than five survive, the titles are retried once. If fewer than three survive after that, you get an error instead of weak copy. Without a voice, titles use plain punctuation with no emoji or brackets.
- **Description.** 600 to 1,200 characters. A hook of up to two lines, then two or three body paragraphs separated by blank lines. A chapter list appears only when the analysis has at least three key moments, the first at 0:00, each at least 10 seconds apart. Placeholders and URLs are rejected and retried once.
- **Hashtags.** 8 to 12, each starting with `#`, at most 30 characters, unique ignoring case. The three strongest come first, because YouTube shows the first three above the title.
- **Lyrics and hook lines.** Used only if you typed them or they appear as on-screen text. At most two lines of under 12 words each, only in the description's first paragraph and in at most one hashtag. Never in titles, and never taken from the audio.
- **Resilience.** Rate-limit and overload errors from the model are retried once after 3 seconds. Raw provider error text never reaches the page.

### Limit meters

- **Titles.** Each shows `n/cap`. Green means it fits the aim. Amber means it is over the aim but under the cap, with the text "May be cut off on phones".
- **Description.** Shows `n/1200`, plus "Short of 600" when it is under the minimum.
- **Hashtags.** Shows the count and highlights the first three chips.
- **Post message.** Shows the length against Discord (2,000) and Telegram (4,096), turning red when over.

### Editing tools

- **Copy.** One title, all titles (one per line), the description as shown, or all hashtags (space separated). A "Copied" toast confirms it, and a hidden-textarea fallback covers browsers that block the clipboard API.
- **Regenerate.** Per section. It replaces only that section and uses your current brief, edited analysis, voice and type.
- **Undo.** One level per section. It enables after a regenerate, an Update copy, or a repeated Generate, and disables again after use.
- **Generate again.** Replaces every result while keeping Undo for each section.
- **Compare with generic titles.** With a voice active, shows channel-matched titles beside plain ones, read-only with Copy buttons. It closes when you regenerate titles or remove the voice.
- **Use this title.** Radio buttons choose the headline for the post. The first title is selected by default.

### Posting

- **Destinations.** Discord and Telegram. A destination whose credentials are not set is disabled and labelled "Not set up". Configured ones are ticked by default.
- **Video link.** Required. Filled automatically for YouTube links, typed by you for uploads, and checked against the accepted link formats.
- **Message.** Selected title, blank line, description, blank line, hashtags joined by spaces, blank line, video link. Plain text only.
- **Exact preview.** The preview is editable and is what gets sent. It rebuilds when the title, description, hashtags or link change, until you edit it by hand. Reset to generated brings back the rebuild.
- **When Post is disabled.** The panel names the reason: no destination ticked, no link, an invalid link, a link missing from the preview, or a message over a ticked destination's limit.
- **Sending.** Both destinations are sent in parallel with a status line for each. A destination that succeeded is unticked automatically, so a retry cannot post twice. Discord messages send with mentions disabled.

#### What arrives in the chats

Both destinations receive the same plain-text message, exactly as it appears in the preview.

<table>
<tr>
<td align="center"><img src="docs/screenshots/discord-post.png" alt="The posted release message in a Discord channel" width="400" /><br />Discord</td>
<td align="center"><img src="docs/screenshots/telegram-post.png" alt="The posted release message in a Telegram chat" width="400" /><br />Telegram</td>
</tr>
</table>

### Privacy and storage

There are no accounts, cookies, local storage or database. A refresh clears everything. Keys, webhook URLs and provider calls stay on the server, and videos go straight to Gemini.

### Adapts to your setup

The page asks `/api/capabilities` what is configured and hides what is not. No video key means no video inputs. No upload support means no upload tab. A missing webhook or bot token means that destination shows "Not set up". `/api/health` lists configuration problems in plain sentences.

## How it works

```mermaid
flowchart LR
    B[Browser<br/>React UI] -->|JSON over HTTPS| S[Next.js route handlers<br/>all secrets live here]
    S --> M[Model adapters]
    M --> G[Gemini API<br/>video analysis and copy]
    M -.->|optional| O[OpenAI-compatible API<br/>copy only]
    S --> Y[YouTube channel page<br/>and Atom feed]
    S --> D[Discord webhook]
    S --> T[Telegram Bot API]
    B -.->|one-time upload URL, no key| F[Gemini Files API]
```

The browser talks only to Cutline's own routes, with one exception. Serverless hosts cap request bodies at around 4.5 MB, so video files go straight from the browser to Gemini through a one-time resumable upload URL that the server creates. That URL carries no API key.

## Quick start

**Prerequisites:** Node.js 20 or newer, npm, and a [Google AI Studio](https://aistudio.google.com/) API key.

```bash
git clone https://github.com/KA-1205/cutline.git
cd cutline
npm install
cp .env.example .env.local
```

Add your `GEMINI_API_KEY` to `.env.local`, then start the dev server. Want a different model? See [Changing the AI model](#changing-the-ai-model).

```bash
npm run dev
```

Open <http://localhost:3000>, click **Try it yourself**, press **Try a sample**, then **Generate**.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Build for production |
| `npm run start` | Serve the production build |
| `npm test` | Run the Vitest unit and route tests |
| `npm run typecheck` | Run `tsc --noEmit` |

## Configuration

Set these in `.env.local` or in your host's project settings.

| Variable | Required | Purpose |
| --- | :---: | --- |
| `GEMINI_API_KEY` | Yes | Video analysis and copy writing in the default config |
| `OPENAI_COMPAT_API_KEY` | No | Key for the optional OpenAI-compatible copy writer |
| `DISCORD_WEBHOOK_URL` | For Discord | HTTPS webhook on `discord.com` or `discordapp.com` |
| `TELEGRAM_BOT_TOKEN` | For Telegram | Bot token for the fixed chat |
| `TELEGRAM_CHAT_ID` | For Telegram | Chat ID, set together with the bot token |

> [!IMPORTANT]
> No variable may start with `NEXT_PUBLIC_`. That prefix would ship the value to the browser.

The UI adapts to what you configure. A destination without credentials has no checkbox, and the video inputs disappear if the active model cannot read video. `GET /api/health` lists configuration problems without exposing any secret.

## Changing the AI model

[`config/models.ts`](./config/models.ts) holds named profiles (provider, model, key variable, capabilities) and assigns two of them to roles.

```ts
roles: {
  videoAnalyzer: 'gemini-flash',  // must support video
  copyWriter: 'gemini-flash',     // or 'openai-compatible-text'
}
```

Example: use an OpenAI-compatible model for the copy and keep Gemini for video.

```ts
'my-writer': {
  provider: 'openai-compatible',
  model: 'your-model-name',
  apiKeyEnv: 'OPENAI_COMPAT_API_KEY',
  baseUrl: 'https://api.your-provider.com/v1',
  temperature: 0.7,
  capabilities: {
    video: false,
    youtubeUrl: false,
    videoUpload: false,
    jsonSchema: true,
  },
},
```

Then set `copyWriter: 'my-writer'`. Writing copy works with any model that returns JSON. Video analysis needs a video-capable model, and direct file upload is currently implemented only for Gemini. Another provider needs its own adapter for that.

To add a provider, write an adapter in `lib/models/adapters/` that implements the interface in `lib/models/types.ts`, add a profile, and point a role at it. Zod validates every adapter output, and raw provider errors never reach the client.

## API

Every route returns JSON with `Cache-Control: no-store`, rejects bodies over 100 KB, and reports errors as `{ "error": { "code": "...", "message": "..." } }`.

| Method | Route | Purpose |
| :---: | --- | --- |
| `GET` | `/api/capabilities` | Which features the UI may offer, as booleans |
| `GET` | `/api/health` | Configuration problems, with no secrets |
| `GET` | `/api/channel?q=` | Read a channel's name and recent titles |
| `POST` | `/api/upload/session` | Start a one-time Gemini resumable upload |
| `POST` | `/api/analyze` | Analyse an uploaded or YouTube video |
| `POST` | `/api/generate` | Write all three sections, or just one |
| `POST` | `/api/post` | Send the post message to Discord, Telegram or both |

## Project structure

<details>
<summary>Show the file tree</summary>

```
app/
  page.tsx            Landing page
  try/page.tsx        The app
  api/                Route handlers
components/           CutlineApp, ReleasePanel, AnalysisPanel,
                      CopyPanels, PostPanel, HeroDemo
config/models.ts      Model profiles and role assignments
lib/
  config.ts           PRODUCT_NAME, sample briefs, env checks
  schemas.ts          Zod schemas and inferred types
  limits.ts           Limits, code-point counting, title cap
  validators.ts       Title, description and hashtag validation
  message.ts          Post message builder
  youtube.ts          Channel and link parsing, feed parsing
  http.ts             safeFetch, with a host allowlist and timeouts
  errors.ts           Error catalog
  models/             Registry, prompts, retry logic, adapters
tests/                Core, adapter and route tests
```

</details>

`limits`, `validators`, `message` and `youtube` do no I/O, so the tests can cover them without mocks.

## Security

- Secrets come only from server environment variables. They never appear in the client bundle, API responses, logs or error messages.
- `safeFetch` handles every outbound server request and allows only `www.youtube.com`, `generativelanguage.googleapis.com`, `discord.com`, `api.telegram.org` and the host of a configured OpenAI-compatible `baseUrl`.
- Cutline accepts a Discord webhook only in the form `https://discord.com/api/webhooks/{id}/{token}`, and it sends `allowed_mentions: { parse: [] }` so nobody gets pinged.
- Uploaded file references must start with the Gemini Files API prefix. YouTube links are normalised strictly before use.
- Zod validates every route input.

## Deployment

Cutline runs on Vercel or any Node 20+ host. It needs no other services.

> [!WARNING]
> There is no rate limiting. Anyone with the deployed link can spend your model quota and post to your Discord and Telegram. Put access control in front of it before you share the link.

> [!NOTE]
> Test the direct upload before you rely on it. It depends on CORS, so try a real short MP4 in your target environment first.

Check your function time limits. `/api/analyze` declares `maxDuration = 90`, `/api/generate` declares 30, and every other route declares 15. Vercel's Hobby plan allows less than 90 seconds, so video analysis may time out there.

## Testing

```bash
npm test
npm run typecheck
```

45 Vitest tests cover the pure logic (limits, validators, message builder, YouTube parsing and feed parsing), landing page feature copy, the model adapters, and every API route. The pure modules do no I/O, so their tests need no mocks.

## Limitations

- Only public YouTube videos work, and only the first 60 seconds are analysed.
- Uploads must be MP4 or MOV, at most 60 seconds and 100 MB.
- Output is English only.
- Nothing is saved, so a refresh clears the results.
- Cutline does not publish to YouTube, schedule posts or make thumbnails.

## Docs

Where this README and the spec differ, the README describes the shipped behaviour.

- [`docs/Cutline Software Requirements Specification.md`](./docs/Cutline%20Software%20Requirements%20Specification.md) is the full spec, with requirement IDs, acceptance tests and the error catalog.

---

<div align="center">

Built with Next.js 15, React 19, strict TypeScript, Zod, Vitest and plain CSS.<br />
Four runtime dependencies: `next`, `react`, `react-dom` and `zod`.

</div>
