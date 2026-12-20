# Cutline: Software Requirements Specification

**Version** 1.0 (draft for review) · **Date** 20 December 2026 · **Structure** ISO/IEC/IEEE 29148 SRS

> **For the implementing AI agent.** Build exactly what this document specifies and nothing more. “Shall” marks a mandatory requirement. Every requirement has an ID; cite IDs in code comments and tests. Section 4 says how each one is verified. Where something is not specified, choose the simplest behaviour consistent with the surrounding requirements and list that choice in your pull request. Do not add accounts, storage, extra providers or extra screens.

## 1 Introduction

### 1.1 Purpose

This document specifies **Cutline**, a web application that turns a short brief, a YouTube channel’s voice and/or a video clip into ready-to-post YouTube titles, a description and hashtags, and can post the result to Discord and Telegram. It is written for AI coding agents and for the human who approves it. The name Cutline is a placeholder and may be changed in one place (`PRODUCT_NAME` in `lib/config.ts`).

### 1.2 Scope

**In scope**

- A text brief plus a content type (song, short film, lyric video, AMV).
- Channel voice: read a public YouTube channel’s recent titles and write in that voice.
- Video input: upload a clip or paste a YouTube link; a model analyses it; the analysis is shown, editable, and drives the copy.
- Copy generation: five titles, one description, 8 to 12 hashtags.
- Limit meters, copy buttons, regenerate, undo, compare-with-generic, a sample brief.
- Posting the result to Discord and Telegram with an exact, editable preview.
- A model config file and model adapters so the AI model can be changed without touching application code.

**Out of scope**

User accounts or login; saved history or any database; storing videos or results; languages other than English; scheduling; publishing to YouTube; thumbnail generation; a model picker in the UI; Python services; dark theme; rate limiting or access codes (accepted risk, see Appendix A, R-3).

**Goals.** A working, fast demo that the studio’s publishing team would use and a reviewer can open from a public link and use without setup.

### 1.3 Product overview

#### 1.3.1 Product perspective

Cutline is a standalone web app with no accounts and no database. A Next.js server holds every secret and talks to all external services. The browser only talks to the Cutline server, with one exception: video files go straight from the browser to Gemini through a one-time upload address that the server creates (no API key is in that address).

```
Browser (React UI)
   │ JSON over HTTPS
   ▼
Next.js server routes (TypeScript)
   ├─ model adapters ─► Gemini API (video analysis + copy)
   │                 └► OpenAI-compatible API (copy only, optional)
   ├─► YouTube channel page + public Atom feed
   ├─► Discord webhook
   └─► Telegram Bot API
Browser ──(one-time upload address)──► Gemini file upload
```

#### 1.3.2 Product functions

| Id | Function | Requirements |
| --- | --- | --- |
| F1 | Inputs: content type, brief, sample | FR-INP |
| F2 | Channel voice | FR-CHN |
| F3 | Video upload or link, analysis | FR-VID |
| F4 | Copy generation and validation | FR-GEN |
| F5 | Limit meters | FR-LIM |
| F6 | Copy, regenerate, undo, update, compare | FR-EDT |
| F7 | Posting to Discord and Telegram | FR-PST |
| F8 | Model configuration and adapters | FR-CFG |

#### 1.3.3 User characteristics

- **Studio team member (primary).** Publishes videos to YouTube, knows the channel, wants copy quickly, is not technical.
- **Reviewer (secondary).** Opens the public link once and judges it. Must reach a useful result within 30 seconds with no sign-up.

#### 1.3.4 Limitations

Public YouTube videos only; only the first 60 seconds of any video are analysed; uploads up to 100 MB and 60 seconds; English output only; nothing survives a page refresh. See 3.6 for the full constraint list.

### 1.4 Definitions

| Term | Meaning |
| --- | --- |
| Brief | Free text (max 1500 characters) describing the release |
| Channel voice | A channel’s name and up to 12 recent titles, used as style examples |
| Content type | One of: song, short film, lyric video, AMV (a detected value may also be “other”) |
| Analysis | Structured description of a video produced by the analyzer model (3.5) |
| Copy kit | The titles, description and hashtags together |
| Section | One of titles, description, hashtags |
| Title cap | Maximum allowed title length (FR-CHN-08) |
| Aim | Preferred title length without a channel voice: 60 |
| Video source | Either an uploaded file or a YouTube link |
| Post message | The exact plain text sent to Discord and Telegram |
| Destination | Discord or Telegram |
| Profile | A named model setup in the config file |
| Role | A job a profile does: video analyzer or copy writer |
| Adapter | Code that lets Cutline talk to one model provider through a common interface |
| Capability | A true/false flag on a profile (video, youtubeUrl, videoUpload, jsonSchema) |
| Code point | One Unicode character; all lengths in this document are counted in code points (`Array.from(text).length`) |

## 2 References

- ISO/IEC/IEEE 29148:2018, Requirements engineering.
- Google Gemini API: generateContent, video understanding (YouTube URLs, video metadata offsets), Files API (resumable upload).
- Discord API: Execute Webhook. Telegram Bot API: sendMessage.
- YouTube public channel Atom feed (`https://www.youtube.com/feeds/videos.xml?channel_id=…`).
- Next.js App Router, Zod, Vitest documentation.

## 3 Specific requirements

### 3.1 External interfaces

#### 3.1.1 User interfaces

One page, light theme only. Desktop (≥ 860 px): R2 is a sticky left column 380 px wide; R3 to R7 stack in the right column. Below 860 px everything stacks in order R2 to R7. No horizontal scroll at 360 px.

**Design tokens (CSS variables).** `--paper #fcfbf7`, `--sheet #ffffff`, `--surface-muted #f4f2ec`, `--ink #111116`, `--soft #57544c`, `--rule #e5e3dc`, `--accent #d96b27` (fills, borders, primary button; accessible text uses `--accent-ink #9a3a0a`), `--amber #b45309` (soft mobile fold bar; text uses `--amber-ink #7c3504`), `--danger #b4233c`, `--ok #1f6f54`. Panels: 1.5 px solid ink border, 5 px radius, tactile `3px 3px 0 rgba(17, 17, 22, 0.1)` shadow. Fonts loaded by a Google Fonts `<link>`: Bricolage Grotesque (headings, 800), Instrument Sans (body, 400/500/600). Visible focus ring: 3 px `--danger`. No moon or anime imagery.

| Id | Region | Exact content (labels and test ids) |
| --- | --- | --- |
| R1 | Header | Title “Cutline”; tagline “Titles, description and hashtags for your next upload.” |
| R2 | Panel “Your release” | **Type** chips (`type-auto` “Auto-detect”, `type-song` “Song”, `type-film` “Short film”, `type-lyric` “Lyric video”, `type-amv` “AMV”). **Brief** textarea `brief`, label “Brief”, placeholder “What is it about? Mention the mood, genre and any hook lines.”, counter “n/1500”, link-button `sample` “Try a sample”. **Channel** input `channel`, label “Channel (optional)”, placeholder “@handle or channel link”, button `read-channel` “Read channel”, status line, link-button `remove-voice` “Remove voice”. **Video (optional)** segmented control “Upload a file” / “YouTube link”; dropzone `video-drop` “Drop an MP4 or MOV, up to 60 seconds and 100 MB”; input `video-link` placeholder “https://youtube.com/watch?v=…”; hint “Only public YouTube videos work. Only the first 60 seconds are analysed.” Primary button `generate` “Generate”, button `cancel` “Cancel” (visible only while busy). Progress stepper `progress`. Error area `error` (role=alert). |
| R3 | Panel “What we saw in the video” (only when an analysis exists) | Fields: Summary, Content type (select), Mood, Genre, Key moments (rows: time + note, add/remove, max 6), On-screen text (list), Audio notes. Notice line. Button `update-copy` “Update copy” (enabled only when a field was edited). |
| R4 | Panel “Titles” | Five rows: radio `use-title-n` “Use this title”, title text, meter, button “Copy”. Toolbar: “Copy all”, “Regenerate”, “Undo”, `compare` “Compare with generic titles” (only when a voice is active). |
| R5 | Panel “Description” | Text with preserved line breaks, counter “n/1200”, toolbar “Copy”, “Regenerate”, “Undo”. |
| R6 | Panel “Hashtags” | Chips (first three highlighted), count, note “The first three show above the title on YouTube.”, toolbar “Copy all”, “Regenerate”, “Undo”. |
| R7 | Panel “Post it” | Input `post-link` “Video link”; checkboxes `dest-discord` “Discord”, `dest-telegram` “Telegram”; textarea `preview` “Message preview” with counters per destination; buttons `reset-preview` “Reset to generated”, `post` “Post”; per-destination status lines. |

Empty state (before any result): “Your copy shows up here. Add a brief or a video, then press Generate.” Toasts (`role=status`, 2.5 s): “Copied”, “Posted to Discord”, “Posted to Telegram”.

#### 3.1.2 Hardware interfaces

None.

#### 3.1.3 Software interfaces

| Id | Service | Use |
| --- | --- | --- |
| SI-1 | Gemini API (`generativelanguage.googleapis.com`) | `POST /v1beta/models/{model}:generateContent` with header `x-goog-api-key`, JSON response schema, thinking budget from config. Video part: `fileData.fileUri` (a Files API uri or a YouTube watch URL) with `videoMetadata {startOffset “0s”, endOffset “60s”}`. Files API: resumable upload start `POST /upload/v1beta/files`, state poll `GET /v1beta/files/{name}`, delete `DELETE /v1beta/files/{name}`. |
| SI-2 | OpenAI-compatible chat API (configured `baseUrl`) | `POST {baseUrl}/chat/completions` with bearer key; JSON mode; copy writer role only. |
| SI-3 | YouTube | `GET https://www.youtube.com/@handle` (to find the channel id) and `GET https://www.youtube.com/feeds/videos.xml?channel_id=UC…` (Atom feed, no API key). |
| SI-4 | Discord webhook | `POST {DISCORD_WEBHOOK_URL}?wait=true`, JSON `{content, allowed_mentions:{parse:[]}}`. |
| SI-5 | Telegram Bot API | `POST https://api.telegram.org/bot{token}/sendMessage`, JSON `{chat_id, text}`; no `parse_mode`. |

#### 3.1.4 Communications interfaces (internal HTTP API)

All routes are Next.js route handlers returning JSON. Errors use one envelope: `{ "error": { "code": string, "message": string } }` with the HTTP status from Appendix C. All request bodies are validated with Zod (3.5); invalid bodies return `BAD_REQUEST` (400).

| Method and path | Purpose | Request | Success response |
| --- | --- | --- | --- |
| GET `/api/capabilities` | What the UI may offer | none | `{ video, videoUpload, youtubeLink, discord, telegram }` booleans only |
| GET `/api/health` | Config problems | none | `{ ok, problems: string[] }` (no secrets) |
| GET `/api/channel?q=` | Read a channel voice | query `q` | `{ id, name, titles: string[], voiceUsable: boolean, warning?: string }` |
| POST `/api/upload/session` | Start a one-time Gemini upload | `{ fileName, mimeType, sizeBytes }` | `{ uploadUrl, method, headers }` |
| POST `/api/analyze` | Analyse a video | `{ source: { kind: “upload”, fileUri, fileName, mimeType } or { kind: “youtube”, url } }` | `{ analysis, notices: string[] }` |
| POST `/api/generate` | Write copy | `GenerateRequest` (3.5) | `GenerateResponse` (3.5) |
| POST `/api/post` | Send the post message | `{ destinations: [“discord”,“telegram”], text, videoLink }` | `{ results: { discord?: Result, telegram?: Result } }` where `Result` is `{ ok: true }` or `{ ok: false, code, message }` |

### 3.2 Functional requirements

All requirements are **Must**. “The server” means the Next.js route handlers; “the page” means the React client.

#### 3.2.1 Inputs (FR-INP)

| Id | Requirement |
| --- | --- |
| FR-INP-01 | The page shall let the user pick one content type: Auto-detect (default), Song, Short film, Lyric video, AMV. |
| FR-INP-02 | The brief shall accept up to 1500 code points (enforced by `maxLength` and re-checked by the server), show a live counter, and treat whitespace-only text as empty. |
| FR-INP-03 | `generate` shall be enabled if and only if (the trimmed brief is non-empty OR a valid video source is present) AND no request is in flight. A channel alone shall not enable it, because a channel only supplies style. |
| FR-INP-04 | A video upload and a YouTube link are mutually exclusive: choosing one clears the other. |
| FR-INP-05 | Each input shall validate on blur and on Generate, show its Appendix C message beside the input, and keep the typed value. |
| FR-INP-06 | `sample` shall replace the brief with the sample for the selected type from Appendix E (Auto-detect uses the song sample). It shall not touch the channel or the video. |

#### 3.2.2 Channel voice (FR-CHN)

| Id | Requirement |
| --- | --- |
| FR-CHN-01 | After trimming, accept: a handle with or without `@` (letters, digits, `.`, `_`, `-`); a URL containing `youtube.com/@handle`; a URL containing `youtube.com/channel/UC…`; a raw channel id (`UC` followed by 22 characters from `A-Z a-z 0-9 _ -`). Anything else returns `CHANNEL_INVALID`. |
| FR-CHN-02 | For a handle the server shall `GET https://www.youtube.com/@handle` (10 s timeout) with headers `user-agent` (browser-like), `accept-language: en`, `cookie: CONSENT=YES+1; SOCS=CAI`, and take the channel id from the first of: the canonical link `https://www.youtube.com/channel/UC…`; the `externalId` field; the `channelId` field. No match returns `CHANNEL_NOT_FOUND`. |
| FR-CHN-03 | The server shall `GET` the Atom feed for that id (10 s timeout). The channel name is the first `<title>` before the first `<entry>`; titles are the `<title>` of each `<entry>` in feed order (newest first), maximum 12. XML entities (named and numeric) shall be decoded. No caching of any kind. No feed or no entries returns `CHANNEL_NO_FEED`. |
| FR-CHN-04 | `read-channel` and the Enter key in the field shall call GET /api/channel. On success the status line reads “Matching the voice of {name} · {n} recent titles read”. |
| FR-CHN-05 | If fewer than 3 titles are found the response shall set `voiceUsable=false`; the page shall not apply a voice and shall show “Only {n} recent titles found, not enough to match a voice. Writing without a channel voice.” |
| FR-CHN-06 | If the channel cannot be read for any reason the page shall show the Appendix C warning, clear the voice, and still allow Generate. |
| FR-CHN-07 | `remove-voice` clears the voice. Editing the channel text also clears it. |
| FR-CHN-08 | **Title cap.** With a usable voice: `cap = min(85, max(30, longestVoiceTitleLength))` and `aim = cap`. Without: `cap = 85` and `aim = 60`. Lengths are in code points. The floor of 30 stops very short channels from producing unusable titles (decision D-4). |
| FR-CHN-09 | If the channel field has text but no voice has been read when Generate is pressed, the page shall read it first under the same rules; a failure shall not block generation. |

#### 3.2.3 Video input and analysis (FR-VID)

| Id | Requirement |
| --- | --- |
| FR-VID-01 | An upload shall accept only `.mp4` (`video/mp4`) and `.mov` (`video/quicktime`), at most 104,857,600 bytes. Otherwise `VIDEO_TYPE` or `VIDEO_TOO_LARGE`. |
| FR-VID-02 | The page shall read the file’s duration from an off-screen `<video>` element. Longer than 60.5 s returns `VIDEO_TOO_LONG` before any upload. If the duration cannot be read, the upload proceeds and the page shows “Could not check the length. Only the first 60 seconds are analysed.” |
| FR-VID-03 | A YouTube link shall match one of `https://www.youtube.com/watch?v=ID`, `https://youtube.com/watch?v=ID`, `https://m.youtube.com/watch?v=ID`, `https://youtu.be/ID`, `https://www.youtube.com/shorts/ID`, where ID is 11 characters from `A-Z a-z 0-9 _ -`. It shall be normalised to `https://www.youtube.com/watch?v=ID` (all other query parameters dropped). Anything else returns `LINK_INVALID`. |
| FR-VID-04 | **Upload flow.** (1) The page calls POST /api/upload/session. The server starts a Gemini resumable upload (headers `X-Goog-Upload-Protocol: resumable`, `X-Goog-Upload-Command: start`, `X-Goog-Upload-Header-Content-Length`, `X-Goog-Upload-Header-Content-Type`) and returns the `x-goog-upload-url` response header as `uploadUrl`, with `method: 'POST'` and `headers: { 'X-Goog-Upload-Offset': '0', 'X-Goog-Upload-Command': 'upload, finalize' }`. (2) The page sends the file bytes to `uploadUrl` using `XMLHttpRequest` so it can show percent progress. (3) The response `{ file: { name, uri, mimeType } }` is passed to POST /api/analyze. |
| FR-VID-05 | For an upload the server shall reject any `fileUri` that does not start with `https://generativelanguage.googleapis.com/v1beta/files/`; poll the file state every 1 s for up to 30 s until `ACTIVE` (`FAILED` or timeout returns `VIDEO_UNREADABLE`); call the analyzer with start 0 s and end 60 s; then delete the file (best effort, errors ignored). |
| FR-VID-06 | For a YouTube link the server shall pass the normalised URL as the video reference with start 0 s and end 60 s, and the response `notices` shall always contain “Analysed the first 60 seconds.” |
| FR-VID-07 | Analyzer output shall be validated with `VideoAnalysisSchema` (3.5). Over-long strings are truncated; key moments are sorted by time, de-duplicated by time, limited to 6, with times from 0:00 to 1:00. Invalid output is retried once, then `ANALYSIS_INVALID`. |
| FR-VID-08 | The analyzer prompt shall follow Appendix D, including: never identify real people from face or voice; never quote lyrics heard in the audio (give only their gist); copy on-screen text exactly as shown. |
| FR-VID-09 | A YouTube video that is private, unlisted, removed or age-restricted returns `VIDEO_UNAVAILABLE`. |
| FR-VID-10 | After a successful analysis the page shall show R3 and continue to copy generation automatically, with no extra click. |
| FR-VID-11 | `cancel` shall abort every in-flight request (`AbortController`), keep all inputs, and return the page to idle. |

#### 3.2.4 Copy generation (FR-GEN)

| Id | Requirement |
| --- | --- |
| FR-GEN-01 | The server shall produce the three sections with one writer call (section `all`) using the structured-output schema; a single section uses a call for that section only. Model “thinking” shall be off by default (profile setting `thinkingBudget: 0`). |
| FR-GEN-02 | Writer inputs: effective content type, brief (may be empty), analysis (may be null), voice titles (may be null), `cap`, `aim`, and the lyric rule (FR-GEN-08). At least one of brief or analysis is required, else `GEN_NO_INPUT`. |
| FR-GEN-03 | **Titles.** Request exactly 5, each different in angle. Without a voice: plain titles with no emoji, brackets or symbols beyond ordinary punctuation. With a voice: match its casing, punctuation, length, and its use of emoji, brackets and symbols, but only to the extent those appear in the voice titles. English only. |
| FR-GEN-04 | **Title enforcement.** After the call, remove any title longer than `cap` and any title equal (ignoring case) to a voice title. If fewer than 5 remain, retry the titles once with a correction note. After the retry, still drop over-cap titles. If fewer than 3 titles remain, return `COPY_INVALID`. A title longer than `cap` shall never reach the page. |
| FR-GEN-05 | **Description.** 600 to 1200 code points including line breaks. Paragraphs are separated by one blank line. Paragraph 1 is the hook (at most 2 lines); then 2 to 3 body paragraphs. Add a chapter block only when the analysis has at least 3 key moments, the first at 0:00, each at least 10 s after the previous one; format `m:ss Label`, one per line, as its own paragraph. No placeholders (square-bracketed text, “TBD”, “link here”), no URLs, no invented dates, credits, numbers or facts. |
| FR-GEN-06 | **Description enforcement.** If the text has a placeholder, a URL, or a length outside 600 to 1200, retry the description once with a correction note. After the retry, show the result with the notice “The description is outside 600 to 1200 characters.” (length case) or remove offending lines (placeholder or URL case). |
| FR-GEN-07 | **Hashtags.** 8 to 12 hashtags. Each starts with `#`, contains only Unicode letters, digits and `_`, is at most 30 code points, and is unique ignoring case. The three strongest come first. Normalise (add `#`, strip spaces and punctuation, de-duplicate) before validating. If fewer than 8 remain, retry once; after the retry accept 3 or more with the notice “Fewer than 8 hashtags were produced.”, else `COPY_INVALID`. |
| FR-GEN-08 | **Lyrics and hooks.** Lyric or hook lines may be used only if the user typed them in the brief or they appear in `analysis.onScreenText`. At most 2 lines, each under 12 words, only in the first paragraph of the description and in at most one hashtag built from the hook phrase. Never in titles. Never taken from audio. |
| FR-GEN-09 | The validators in FR-GEN-04 to 07 shall be pure functions in `lib/validators.ts` with no I/O. |
| FR-GEN-10 | On `RATE_LIMITED` or `OVERLOADED` from the model, retry once after 3 s; then return the error. |
| FR-GEN-11 | The response includes `notices: string[]`; the page shows each notice under its section. |
| FR-GEN-12 | “Compare with generic” (FR-EDT-05) calls section `titles` with `voice: null`; `cap` and `aim` then follow the no-voice rule. |

#### 3.2.5 Limit meters (FR-LIM)

| Id | Requirement |
| --- | --- |
| FR-LIM-01 | Each title shall show a meter “n/cap”. Green when n ≤ aim; amber when aim < n ≤ cap with the text “May be cut off on phones”. |
| FR-LIM-02 | The description shall show “n/1200” and, when n < 600, the text “Short of 600”. |
| FR-LIM-03 | The hashtag panel shall show the count and highlight the first three chips. |
| FR-LIM-04 | The post preview shall show “n/2000 Discord” and “n/4096 Telegram”, red when exceeded. |

#### 3.2.6 Editing tools (FR-EDT)

| Id | Requirement |
| --- | --- |
| FR-EDT-01 | Copy buttons: per title (that title), Titles “Copy all” (titles joined by line breaks), Description “Copy” (as shown), Hashtags “Copy all” (joined by spaces). Use `navigator.clipboard.writeText`, with a hidden-textarea fallback; then show the toast “Copied”. |
| FR-EDT-02 | “Regenerate” on a section shall call /api/generate for that section with the current brief, analysis (as edited), voice and type, and replace only that section. |
| FR-EDT-03 | “Undo” shall restore the previous version of that section, one level deep, kept in page memory. It is enabled only after a regenerate, an Update copy, or a repeated Generate replaced that section, and it disables again after use. |
| FR-EDT-04 | R3 fields are editable. Editing marks the analysis as changed; `update-copy` becomes enabled and, when pressed, calls section `all` with the edited analysis, replaces all three sections (keeping Undo for each), and clears the changed flag. Editing never calls the model by itself. |
| FR-EDT-05 | `compare` (only when a voice is active and titles exist) shows the voice titles and the generic titles side by side, with “Hide comparison”. The generic titles are read-only with Copy buttons. The comparison is removed when titles are regenerated or the voice is removed. |
| FR-EDT-06 | Titles have radios “Use this title”; the first title is selected by default and the selection feeds the post message. |
| FR-EDT-07 | Pressing Generate again shall replace all results (keeping Undo per section). |
| FR-EDT-08 | No state is persisted: no cookies, no localStorage, no server storage. A refresh clears everything. |

#### 3.2.7 Posting (FR-PST)

| Id | Requirement |
| --- | --- |
| FR-PST-01 | R7 appears once a copy kit exists. |
| FR-PST-02 | `post-link` is required. It is filled automatically with the normalised URL when the video source is a YouTube link, and is editable. It shall match FR-VID-03; otherwise `LINK_INVALID`. For an uploaded file the user types the link. |
| FR-PST-03 | Destination checkboxes come from /api/capabilities. A destination that is not set up is disabled and labelled “Not set up”. Configured destinations are ticked by default. |
| FR-PST-04 | **Post message** = selected title, blank line, description, blank line, hashtags joined by single spaces, blank line, video link. Plain text only; no markup, no `parse_mode`. |
| FR-PST-05 | `preview` shows the post message and is editable. It rebuilds automatically when the selected title, description, hashtags or link change, unless the user has edited it; after a manual edit it stops rebuilding until `reset-preview` is pressed. |
| FR-PST-06 | `post` is enabled only if at least one destination is ticked, the preview contains the video link, no ticked destination is over its limit (Discord 2000, Telegram 4096 code points), and no post is in flight. Otherwise a message beside the button names the reason (Appendix C). |
| FR-PST-07 | POST /api/post shall validate the body, re-check lengths and the link, and send to each ticked destination in parallel. Discord: JSON `{ content: text, allowed_mentions: { parse: [] } }` to the webhook with `?wait=true`. Telegram: JSON `{ chat_id, text }` to `sendMessage`. Success means HTTP 2xx (Discord) or `ok: true` (Telegram). Timeout 10 s each. |
| FR-PST-08 | Each destination shows its own status line: “Posted to Discord”, “Posted to Telegram”, or its error message. A destination that succeeded is unticked automatically so a retry cannot post twice. |

#### 3.2.8 Model configuration and adapters (FR-CFG)

| Id | Requirement |
| --- | --- |
| FR-CFG-01 | `config/models.ts` shall export the model config (type in 3.5). Two roles, `videoAnalyzer` and `copyWriter`, each name a profile. Both default to the **first profile**, `gemini-flash` (provider `gemini`, model `gemini-2.5-flash`, key env `GEMINI_API_KEY`). A second example profile `openai-compatible-text` is included but not assigned to a role. |
| FR-CFG-02 | Every provider shall be an adapter implementing `ModelAdapter` (3.5). `lib/models/registry.ts` maps the provider string to an adapter. Version 1 ships `gemini` (all methods) and `openai-compatible` (`writeCopy` only). |
| FR-CFG-03 | Adding a provider shall require only: one new file in `lib/models/adapters/`, one line in the registry, and a profile in the config. No route or UI change. |
| FR-CFG-04 | Adapters shall map provider failures to `AdapterError` codes: `AUTH`, `RATE_LIMITED`, `OVERLOADED`, `TIMEOUT`, `BAD_RESPONSE`, `UNSUPPORTED`, `CONTENT_BLOCKED`, `VIDEO_UNREADABLE`. Raw provider text is never returned to the client. |
| FR-CFG-05 | **Validation.** At first request and in GET /api/health the server shall check: both roles reference existing profiles; the key environment variable is set; the analyzer profile has `capabilities.video`; the writer profile can return JSON; an `openai-compatible` `baseUrl` is HTTPS. Problems are listed as plain sentences without secrets. |
| FR-CFG-06 | GET /api/capabilities shall return booleans only: `video` (analyzer valid), `videoUpload` (analyzer valid and `capabilities.videoUpload`), `youtubeLink` (analyzer valid and `capabilities.youtubeUrl`), `discord`, `telegram`. |
| FR-CFG-07 | The page shall fetch capabilities on load and hide or disable what is false: no video section if `video` is false; no upload tab if `videoUpload` is false; no link tab if `youtubeLink` is false; “Not set up” on destinations. |
| FR-CFG-08 | The model is chosen only in the config file. There is no model picker in the UI. |

### 3.3 Usability requirements

| Id | Requirement |
| --- | --- |
| UX-01 | While busy, `progress` shows steps: text only “Writing copy”; upload “Uploading n%”, “Analysing the video”, “Writing copy”; link “Analysing the video”, “Writing copy”. The current step is marked. |
| UX-02 | `cancel` is visible while busy (FR-VID-11). Inputs are never cleared by an error or a cancel. |
| UX-03 | Every control gives visible feedback within 100 ms of activation (pressed state, loading label, or toast). |
| UX-04 | Every error says what happened and what to do next, in the Appendix C wording, in the region where it occurred (`role=alert`). Errors never apologise and never show provider text. |
| UX-05 | Hint text appears under each input as listed in 3.1.1. |
| UX-06 | While writing, each result panel shows a grey skeleton; all three sections appear together when the response arrives. |
| UX-07 | Every control is reachable by keyboard with a visible focus ring; every input has an associated `<label>`; Enter in `channel` reads the channel. |
| UX-08 | Layout follows 3.1.1; no horizontal scroll at 360 px. `prefers-reduced-motion` disables all transitions. |
| UX-09 | A reviewer shall be able to press `sample` then `generate` and see a full result with no other setup. |

### 3.4 Performance requirements

These are the only timing requirements. Targets are goals; timeouts are mandatory.

| Id | Requirement |
| --- | --- |
| PERF-01 | Text generation: one model call, thinking off. Target 8 s or less typical. Hard timeout 30 s, then `TIMEOUT`. |
| PERF-02 | Video analysis: only the first 60 s is read. Target 30 s or less typical for a 60 s clip, excluding upload. Hard timeout 90 s, then `TIMEOUT`. |
| PERF-03 | Channel read: 10 s per outbound request. Post: 10 s per destination. |
| PERF-04 | The transient retry in FR-GEN-10 shall not extend a call beyond its hard timeout. |
| PERF-05 | Route handlers shall declare `maxDuration`: 90 for `/api/analyze`, 30 for `/api/generate`, 15 for the others. If the hosting plan allows less, README shall say so (Appendix A, R-2). |

### 3.5 Logical database requirements

There is no database and no persistent storage (FR-EDT-08). The data below exists only in a request or in page memory. All types live in `lib/schemas.ts` as Zod schemas with inferred TypeScript types.

```ts
type ContentType = 'song' | 'film' | 'lyric' | 'amv';
type DetectedType = ContentType | 'other';
type Section = 'titles' | 'description' | 'hashtags';

interface KeyMoment { time: string /* m:ss, 0:00 to 1:00 */; note: string /* max 100 */ }
interface VideoAnalysis {
  summary: string;          // max 400
  contentType: DetectedType;
  mood: string;             // max 80
  genre: string;            // max 80
  keyMoments: KeyMoment[];  // 0 to 6
  onScreenText: string[];   // 0 to 10 items, each max 100
  audioNotes: string;       // max 200
}
interface ChannelVoice { name: string; titles: string[] /* 3 to 12 */ }
interface GenerateRequest {
  contentType: ContentType | 'auto';
  brief: string;            // 0 to 1500
  voice: ChannelVoice | null;
  analysis: VideoAnalysis | null;
  section: 'all' | Section;
}
interface CopyKit { titles: string[]; description: string; hashtags: string[] }
interface GenerateResponse { kit: Partial<CopyKit>; titleCap: number; titleAim: number; notices: string[] }

// Model configuration (config/models.ts)
interface Capabilities { video: boolean; youtubeUrl: boolean; videoUpload: boolean; jsonSchema: boolean }
interface ModelProfile {
  provider: 'gemini' | 'openai-compatible';
  model: string;
  apiKeyEnv: string;          // name of the env var, never the key
  baseUrl?: string;           // openai-compatible only
  temperature: number;
  thinkingBudget?: number;    // gemini; default 0
  capabilities: Capabilities;
}
interface ModelConfig {
  profiles: Record<string, ModelProfile>;
  roles: { videoAnalyzer: string; copyWriter: string }; // both default to 'gemini-flash'
}

interface ModelAdapter {
  readonly capabilities: Capabilities;
  writeCopy(input: WriteCopyInput, opts: { signal: AbortSignal }): Promise<unknown>;
  analyzeVideo?(input: AnalyzeInput, opts: { signal: AbortSignal }): Promise<unknown>;
  createUploadSession?(file: { fileName: string; mimeType: string; sizeBytes: number }): Promise<UploadSession>;
  deleteUploadedFile?(fileName: string): Promise<void>;
}
```

`WriteCopyInput`, `AnalyzeInput` and `UploadSession` carry exactly the fields named in FR-GEN-02, FR-VID-04 to 06. Adapter outputs are `unknown` and are always validated by Zod before use.

**Page state (React memory only):** `contentType`, `brief`, `channelText`, `voice`, `videoSource`, `analysis`, `analysisChanged`, `kit`, `previous` (one prior value per section), `selectedTitleIndex`, `genericTitles`, `postLink`, `destinations`, `previewText`, `previewEdited`, `busyStep`, `notices`, `errors`.

### 3.6 Design constraints

| Id | Constraint |
| --- | --- |
| DC-01 | Single app: Next.js 15 (App Router), React 19, **TypeScript with `strict: true`**, Node 20 or newer. No Python. |
| DC-02 | Hosted on Vercel; configured only through environment variables (Appendix B). |
| DC-03 | Allowed runtime dependencies: `next`, `react`, `react-dom`, `zod`. Dev: `typescript`, `vitest`, type packages. No CSS framework (plain CSS in `app/globals.css`), no state library, no UI kit. |
| DC-04 | Folder layout: `app/page.tsx`, `app/layout.tsx`, `app/globals.css`; `app/api/{capabilities,health,channel,upload/session,analyze,generate,post}/route.ts`; `components/`; `lib/{config,schemas,limits,validators,message,youtube,http,errors}.ts`; `lib/models/{types,registry}.ts` and `lib/models/adapters/{gemini,openai-compatible}.ts`; `config/models.ts`; `tests/`. |
| DC-05 | Pure logic (limits, validators, parsing, message building) has no I/O and is unit tested (Section 4). |
| DC-06 | English-only interface and output. |
| DC-07 | Scripts: `dev`, `build`, `start`, `test` (Vitest), `typecheck` (`tsc --noEmit`). |

### 3.7 Software system attributes

**Security**

| Id | Requirement |
| --- | --- |
| SEC-01 | Provider keys, the Discord webhook URL, the Telegram bot token and chat id are read only from server environment variables. They shall never be in any `NEXT_PUBLIC_` variable, client bundle, API response, log line or error message. |
| SEC-02 | The browser shall call only Cutline’s own routes, with one exception: the one-time Gemini upload address (Appendix A, R-1), which contains no key. |
| SEC-03 | All outbound server requests go through `lib/http.ts`, which rejects any host not in this list: `www.youtube.com`, `generativelanguage.googleapis.com`, `discord.com`, `api.telegram.org`, and the host of a configured `openai-compatible` `baseUrl`. |
| SEC-04 | `DISCORD_WEBHOOK_URL` is accepted only if it is an HTTPS URL on `discord.com` or `discordapp.com` with the path `/api/webhooks/{digits}/{token}`; otherwise Discord counts as not set up. |
| SEC-05 | Discord posts shall set `allowed_mentions.parse` to an empty list so that no one is pinged. |
| SEC-06 | Every route validates its input with Zod and rejects bodies over 100 KB (the video file never goes through the server). |
| SEC-07 | Upload references are accepted only with the Files API prefix (FR-VID-05); YouTube links only after strict normalisation (FR-VID-03). |
| SEC-08 | All API responses carry `Cache-Control: no-store`. |

**Reliability.** REL-01: every external call has a timeout and returns a typed error. REL-02: malformed model output never crashes a route (validate, retry once, then a clean error). REL-03: one destination failing never affects the other.

**Maintainability.** MNT-01: no `any`. MNT-02: adding a provider follows FR-CFG-03. MNT-03: `PRODUCT_NAME` is defined once.

**Portability.** PORT-01: `npm install`, `npm run dev`, `npm run build`, `npm start` work on Node 20+; deployment to Vercel needs only the Appendix B variables.

### 3.8 Supporting information

Section 4 gives verification. Appendices: A assumptions, dependencies and risks; B environment variables; C error and message catalogue; D prompt requirements; E sample briefs; F decision log and items to confirm.

## 4 Verification

### 4.1 Methods

**T** = automated test (Vitest for pure logic, route tests with a fake adapter and mocked `fetch`). **D** = demonstration by hand on the running app. **I** = inspection of code, bundle or configuration. The build is accepted when `npm run typecheck`, `npm test` and `npm run build` pass and every acceptance test in 4.3 passes.

### 4.2 Unit tests with required vectors

| Function (file) | Input | Expected |
| --- | --- | --- |
| `parseChannelInput` (`youtube.ts`) | `@thebeat` / `thebeat` / `https://www.youtube.com/@thebeat/videos` | handle `@thebeat` for all three |
|  | `https://www.youtube.com/channel/UCabcdefghijklmnopqrstuv` | id `UCabcdefghijklmnopqrstuv` |
|  | `hello world`, empty string | invalid |
| `parseVideoLink` | `https://youtu.be/dQw4w9WgXcQ?t=10` | `https://www.youtube.com/watch?v=dQw4w9WgXcQ` |
|  | `https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL1` | `https://www.youtube.com/watch?v=dQw4w9WgXcQ` |
|  | `https://www.youtube.com/shorts/dQw4w9WgXcQ` | `https://www.youtube.com/watch?v=dQw4w9WgXcQ` |
|  | `https://vimeo.com/123`, `https://www.youtube.com/watch?v=short`, `http://youtu.be/dQw4w9WgXcQ` | null |
| `computeTitleCap` (`limits.ts`) | no voice | cap 85, aim 60 |
|  | voice with longest title 10 | cap 30, aim 30 |
|  | longest 62 | cap 62, aim 62 |
|  | longest 120 | cap 85, aim 85 |
| `countChars` | a, a grinning-face emoji, b (3 characters); empty string | 3; 0 |
| `normalizeHashtags` (`validators.ts`) | `['summer vibes','#Summer','#summer','#Night_Drive!','']` | `['#summervibes','#Summer','#Night_Drive']` |
| `enforceTitles` | cap 40; voice `['Summer Out','Night Drive','Neon Rain']`; titles `['Night Drive','A brand new title', 41 x characters]` | titles `['A brand new title']`, `needsRetry: true` |
| `validateDescription` | 599 / 600 / 1200 / 1201 characters | length issue / ok / ok / length issue |
|  | text containing `[link here]`; text containing `https://x.com` | `placeholder`; `url` |
| `chaptersEligible` | moments 0:00, 0:20, 0:45 | true |
|  | 0:05, 0:30, 0:50 (first not 0:00); 0:00, 0:05, 0:30 (gap under 10 s); only two moments | false; false; false |
| `buildPostMessage` (`message.ts`) | title `T`, description `D`, hashtags `#a #b`, link `L` | `T\n\nD\n\n#a #b\n\nL` |
| `limitStatus` | 2000 / 2001 characters | Discord ok / over by 1; Telegram ok for both |
| `decodeEntities` | `Rock &amp; Roll &#39;99` | `Rock & Roll '99` |
| `parseFeed` | Atom text with a feed title and two entries | name, two titles in order |
| `extractChannelId` | page with canonical link, or only `externalId`, or only `channelId` | the id in each case |
| `isDiscordWebhook` | `https://discord.com/api/webhooks/123/abc-DEF_1` | true |
|  | `https://evil.com/api/webhooks/123/abc`, `http://discord.com/api/webhooks/123/abc` | false |
| `safeFetch` (`http.ts`) | `https://evil.com/x` | throws before any request |
| `validateConfig` (`config.ts`) | role names a missing profile; analyzer profile without `video`; key variable unset | one plain-sentence problem each |
| `/api/generate` with a fake adapter | adapter returns malformed JSON twice | `BAD_RESPONSE` after exactly one retry |
| `/api/generate` | brief empty and analysis null | `GEN_NO_INPUT` (400) |
| `/api/post` | text over 2000 to Discord | `BAD_REQUEST`, nothing sent |

### 4.3 Acceptance tests

| Id | Given | When | Then | Covers | Method |
| --- | --- | --- | --- | --- | --- |
| AT-01 | A fresh page, Gemini configured | Press `sample`, then `generate` | Five titles, a description of 600 to 1200 characters in paragraphs, 8 to 12 hashtags appear within the PERF-01 timeout | FR-INP-06, FR-GEN, UX-09 | D |
| AT-02 | Empty brief, no video, channel text filled | Look at `generate` | Disabled; becomes enabled when a brief or a valid video source exists | FR-INP-03 | T, D |
| AT-03 | A public channel whose longest recent title is 41 characters | Read the channel, generate | Status line shows name and count; every title is 41 characters or fewer; meters show n/41 | FR-CHN-04, FR-CHN-08, FR-GEN-04, FR-LIM-01 | D |
| AT-04 | A nonexistent handle | Read the channel, then generate with a brief | Warning shown, voice cleared, generation still works | FR-CHN-06, FR-CHN-09 | D |
| AT-05 | A channel with 2 public videos | Read the channel | The “Only 2 recent titles found…” warning shows; no voice applied; `compare` hidden | FR-CHN-05 | D |
| AT-06 | A usable voice and generated titles | Press `compare` | Two columns appear; generic titles obey cap 85 and aim 60; “Hide comparison” works; regenerating titles removes it | FR-EDT-05, FR-GEN-12 | D |
| AT-07 | A 30 s MP4 under 100 MB | Choose the file, press `generate` | Stepper shows Uploading n%, Analysing, Writing; R3 appears with all analysis fields; copy follows automatically | FR-VID-04 to 10, UX-01 | D |
| AT-08 | A PNG file; a 120 MB MP4; a 90 s MP4 | Choose each | `VIDEO_TYPE`, `VIDEO_TOO_LARGE`, `VIDEO_TOO_LONG` shown; nothing is uploaded | FR-VID-01, FR-VID-02 | T, D |
| AT-09 | A public YouTube link with extra parameters | Paste and generate | Link normalised; notice “Analysed the first 60 seconds.”; `post-link` is pre-filled | FR-VID-03, FR-VID-06, FR-PST-02 | D |
| AT-10 | A private YouTube video link | Generate | `VIDEO_UNAVAILABLE` message; inputs kept | FR-VID-09 | D |
| AT-11 | An analysis is showing | Edit Mood, press `update-copy`; then press Undo on Titles | Edit alone calls nothing; Update copy rewrites all three sections; Undo restores the previous titles only | FR-EDT-03, FR-EDT-04 | D |
| AT-12 | A full result | Press Regenerate on Hashtags | Only hashtags change; titles and description are identical to before | FR-EDT-02 | T, D |
| AT-13 | Both destinations configured, a full result | Pick title 3, enter a link, tick both, press `post` | Preview equals the FR-PST-04 template with title 3; both status lines show Posted; both are then unticked | FR-PST-04 to 08, FR-EDT-06 | D |
| AT-14 | The preview edited to 2100 characters | Tick Discord | Counter red; `post` disabled with the “Too long for Discord by 100 characters…” message; unticking Discord re-enables | FR-PST-06, FR-LIM-04 | T, D |
| AT-15 | `TELEGRAM_BOT_TOKEN` unset | Load the page | Telegram is disabled and labelled “Not set up”; with an unusable analyzer profile the video section is hidden | FR-CFG-06, FR-CFG-07, FR-PST-03 | D |
| AT-16 | Config changed so `copyWriter` uses `openai-compatible-text` | Generate from a brief | Copy is produced by that adapter; video analysis still uses Gemini; no other file changed | FR-CFG-01 to 03 | D, I |
| AT-17 | A production build with all variables set | Search the client bundle, every API response, and the server logs for each secret value | None found; no `NEXT_PUBLIC_` secret exists | SEC-01, SEC-02 | I, T |
| AT-18 | A model call that never answers | Generate | After the hard timeout a `TIMEOUT` message shows, inputs are kept, and the page is usable again | PERF-01, PERF-02, UX-02 | T |
| AT-19 | Analysis in progress | Press `cancel` | Requests abort; inputs remain; page returns to idle | FR-VID-11 | D |
| AT-20 | Any result | Refresh the page | Everything is empty; nothing was stored | FR-EDT-08 | D, I |
| AT-21 | A brief containing the hook line “we ride at dawn” | Generate | The line may appear only in the first description paragraph and in at most one hashtag, never in a title; a brief with no hook produces no quoted lyric | FR-GEN-08 | D, I |
| AT-22 | Gemini returns HTTP 429 once, then succeeds | Generate | One automatic retry after 3 s; result shown without an error | FR-GEN-10 | T |

### 4.4 Traceability

| Requirement group | Verified by |
| --- | --- |
| FR-INP | AT-01, AT-02, unit tests |
| FR-CHN | AT-03, AT-04, AT-05, unit tests |
| FR-VID | AT-07 to AT-10, AT-19, unit tests |
| FR-GEN | AT-01, AT-03, AT-21, AT-22, unit tests |
| FR-LIM | AT-03, AT-14 |
| FR-EDT | AT-06, AT-11, AT-12, AT-20 |
| FR-PST | AT-09, AT-13, AT-14, AT-15 |
| FR-CFG | AT-15, AT-16, unit tests |
| UX, PERF | AT-01, AT-07, AT-18, AT-19 |
| SEC, REL | AT-17, unit tests |

## 5 Appendices

### Appendix A: Assumptions, dependencies and risks

| Id | Item |
| --- | --- |
| A-1 | Gemini 2.5 Flash accepts video, returns JSON that matches a schema, and allows a thinking budget of 0. |
| A-2 | Gemini can read only **public** YouTube videos. |
| A-3 | Uploaded Gemini files are kept by Gemini for a limited time (currently 48 hours); Cutline deletes them after analysis, and a cancelled upload simply expires. |
| A-4 | The YouTube channel page and Atom feed stay readable without a key. The handle lookup depends on page markup that may change; FR-CHN-02 lists three fallbacks. |
| A-5 | Discord allows 2000 characters and Telegram 4096 per message; Cutline counts code points as an approximation. |
| R-1 | **Upload address exposure.** Vercel rejects request bodies over about 4.5 MB, so a large video cannot pass through Cutline’s server. The browser therefore uploads to a one-time Gemini address created by the server. The address holds no key, but the browser does call it. **Verify first** that a browser POST to that address works (cross-origin rules). If it does not, the upload design must change (for example a host without the body limit) and this SRS must be revised. |
| R-2 | `maxDuration` of 90 s for `/api/analyze` may exceed what the chosen Vercel plan allows. Check the plan and record the real limit in the README. |
| R-3 | No rate limiting or access code (user decision). Anyone with the link can use the model quota and post to the configured Discord and Telegram channel. |
| R-4 | Free-tier model quotas may cause `RATE_LIMITED`; the app retries once, then tells the user. |

### Appendix B: Environment variables

None of these may start with `NEXT_PUBLIC_`. The model name is in `config/models.ts`, not in the environment.

| Variable | Needed when | Meaning |
| --- | --- | --- |
| `GEMINI_API_KEY` | Default config (always, unless both roles use another profile) | Google AI Studio key |
| `OPENAI_COMPAT_API_KEY` | A profile with provider `openai-compatible` is assigned to a role | Key for that provider |
| `DISCORD_WEBHOOK_URL` | Discord posting wanted | Webhook of the one fixed channel |
| `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` | Telegram posting wanted (both required) | Bot token and the one fixed chat |

`.env.example` shall list all four with empty values and a one-line comment each.

### Appendix C: Error and message catalogue

The message text is exact. `{D}` is Discord or Telegram.

| Code | HTTP | Message |
| --- | --- | --- |
| `BAD_REQUEST` | 400 | Something was wrong with that request. Check your inputs and try again. |
| `GEN_NO_INPUT` | 400 | Add a brief or a video first. |
| (client) brief length | n/a | The brief is over 1500 characters. Shorten it. |
| `CHANNEL_INVALID` | 400 | That doesn’t look like a channel. Paste an @handle, a channel link or a channel ID. |
| `CHANNEL_NOT_FOUND` | 404 | We couldn’t find that channel. Try the full channel link. You can still generate without a voice. |
| `CHANNEL_NO_FEED` | 404 | That channel has no public videos to learn from. You can still generate without a voice. |
| `CHANNEL_BLOCKED` | 502 | YouTube didn’t let us read that channel right now. Try again later, or generate without a voice. |
| `CHANNEL_TIMEOUT` | 504 | YouTube took too long to answer. Try again, or generate without a voice. |
| `VIDEO_TYPE` | 400 | Use an MP4 or MOV file. |
| `VIDEO_TOO_LARGE` | 400 | That file is over 100 MB. Use a smaller file. |
| `VIDEO_TOO_LONG` | 400 | That video is longer than 60 seconds. Trim it to 60 seconds or less. |
| `LINK_INVALID` | 400 | Paste a public YouTube link, like https://youtube.com/watch?v=… |
| `VIDEO_UNAVAILABLE` | 422 | We couldn’t open that video. Only public YouTube videos work. |
| `VIDEO_UNREADABLE` | 422 | We couldn’t read that video. Try another file or an MP4 export. |
| (client) upload | n/a | The upload failed. Check your connection and try again. |
| `ANALYSIS_INVALID` | 502 | The AI’s reading of the video was unusable. Try again. |
| `COPY_INVALID` | 502 | The AI’s copy didn’t meet the rules. Try Regenerate. |
| `RATE_LIMITED` | 429 | The AI is busy right now. Wait a few seconds and try again. |
| `OVERLOADED` | 503 | The AI is overloaded. Try again in a minute. |
| `TIMEOUT` | 504 | That took too long and was stopped. Try again. |
| `AUTH` | 500 | The AI isn’t set up correctly on the server. Tell the site owner. |
| `UNSUPPORTED` | 400 | The configured model can’t do that. |
| `CONTENT_BLOCKED` | 422 | The AI declined to process that content. Try different wording or another video. |
| `BAD_RESPONSE` | 502 | The AI returned something unreadable. Try again. |
| `POST_NOT_CONFIGURED` | 400 | {D} is not set up. |
| (client) no link | n/a | Add the video link to the message before posting. |
| (client) too long | n/a | Too long for {D} by {n} characters. Shorten the message or untick {D}. |
| `POST_FAILED` | 502 | {D} didn’t accept the message. Check the server settings and try again. |
| `POST_TIMEOUT` | 504 | {D} took too long to answer. Try again. |
| `INTERNAL` | 500 | Something went wrong on our side. Try again. |

### Appendix D: Prompt requirements

Exact wording is the implementer’s choice; each point below shall be present.

**Analyzer prompt.** Describe the video in the fields of `VideoAnalysis` only; read only the first 60 seconds; detect the content type (song, short film, lyric video, AMV, other); never identify real people from their face or voice; describe people generically; never quote lyrics heard in the audio, give only their gist; copy on-screen text exactly as shown; times as `m:ss`; return JSON only.

**Writer prompt.** Context: the user is a creator preparing a YouTube upload. Include: effective content type and its guidance (song: lead with the title and mood, name the genre; short film: sell the premise, no spoilers; lyric video: include song and artist if given, at least one title contains “lyrics”; AMV: name the anime and the song if given, mention edit style); the brief; the analysis (if any); the voice block (channel name and its titles, with the instruction to match style and not copy any title); the title rules (count 5, `cap`, `aim`, emoji and symbols only if the voice uses them); the description structure (FR-GEN-05), including the exact chapter lines to use when eligible and a statement that no chapters are written otherwise; the hashtag rules (FR-GEN-07); the lyric rule with the exact allowed lines quoted from the brief or on-screen text (FR-GEN-08); “never invent dates, credits, numbers, links or facts”; English only; return JSON matching the schema. A retry adds one sentence naming what was wrong.

### Appendix E: Sample briefs (for `sample`)

- **Song:** A slow synthwave track about a lighthouse keeper who talks to the moon every night. Warm analog synths, soft vocals, a one-take video of a small coastal town at dusk.
- **Short film:** A four-minute anime-style short about a girl who repairs broken clocks and finds one that runs backwards. Quiet, nostalgic, hand-painted backgrounds.
- **Lyric video:** An upbeat indie pop song about missing the last train home. Bright neon city, hand-drawn text that moves with the beat. Hook: “one more stop”.
- **AMV:** Fast sword fights cut to a heavy drum and bass track. Sharp beat-synced edits, red and black colour grade.

### Appendix F: Decision log and items to confirm

| Id | Decision | Source |
| --- | --- | --- |
| D-1 | SRS follows the ISO/IEC/IEEE 29148 section structure and describes the product to build, not existing code | You |
| D-2 | Product is neutral (no studio branding); name Cutline is a placeholder | You |
| D-3 | Both the publishing team member (primary) and the reviewer are users | You |
| D-4 | Title cap equals the channel’s longest recent title, never over 85; with no channel aim 60, never over 85 | You; the floor of 30 is **my addition** |
| D-5 | Titles over the cap are dropped, never shown | **My addition** (to make “never over 85” enforceable) |
| D-6 | Description 600 to 1200 characters in paragraphs; 8 to 12 hashtags | You |
| D-7 | Hashtags are at most 30 characters each; chapters appear only under the FR-GEN-05 conditions | **My addition** |
| D-8 | Lyrics and hooks only if typed by the user or on screen, used only in the description and one hashtag | You |
| D-9 | Video up to 60 s and 100 MB, MP4 or MOV, or a YouTube link (first 60 s); the analysis is shown and editable; titles update on Update copy | You |
| D-10 | Gemini by default through a config file and adapters; the first profile is the default | You |
| D-11 | Discord and Telegram via server environment variables to one fixed channel; one plain-text message with the video link and an exact preview | You |
| D-12 | No accounts, database or storage; no rate limits | You |
| D-13 | One Next.js and TypeScript app; Python not used | You |
| D-14 | Browser uploads video to a one-time Gemini address (the only direct browser call) | You accepted; see R-1 |
| D-15 | A channel alone does not enable Generate | You accepted my rule, but you earlier said any one input is enough: **confirm** |

**Please confirm or change:** D-4 floor of 30, D-5, D-7, D-14 (and the risk R-1 check), D-15, and the product name.
