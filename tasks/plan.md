# Implementation Plan: Cutline

Source spec: [Cutline Software Requirements Specification.md](../Cutline%20Software%20Requirements%20Specification.md)

## Overview
Build Cutline, a standalone Next.js 15 + React 19 + TypeScript (`strict: true`) web app that turns a brief, optional YouTube channel voice, and/or optional video (MP4/MOV upload up to 60 s / 100 MB or public YouTube link) into 5 titles, a 600–1200 code-point description, and 8–12 hashtags, with live limit meters, editing tools, and exact-preview posting to Discord and Telegram.

## Architecture Decisions
- **Single-app Next.js App Router (DC-01, DC-03):** No Tailwind, no UI kits, no state library, no database. Plain CSS with SRS design tokens in `app/globals.css`.
- **Server-only secrets & allowlisted HTTP (SEC-01..SEC-08):** All outbound calls pass through `lib/http.ts` (`safeFetch`) with explicit host allowlist and AbortSignal timeouts. Request bodies capped at 100 KB.
- **Direct browser upload to Gemini Files API (FR-VID-04, D-14):** Server starts a resumable session via `POST /api/upload/session` and returns the key-free one-time `uploadUrl`; browser uploads via `XMLHttpRequest` for percent progress.
- **Pure logic separated from I/O (DC-05):** `limits`, `validators`, `message`, `youtube` parsers, and `validateConfig` are pure and exhaustively unit-tested against SRS 4.2 vectors.
- **Adapter pattern (FR-CFG-01..03):** `config/models.ts` + `lib/models/registry.ts` decouple routes/UI from provider adapters (`gemini`, `openai-compatible`).
- **SRS Appendix F defaults accepted:** Proceeding with D-4 floor of 30, D-5 dropping over-cap titles, D-7 hashtag max 30 chars & chapter rules, D-14 direct upload, D-15 channel alone does not enable Generate, and product name `Cutline`.

## Task List

See [tasks/todo.md](./todo.md) for the live checklist.

### Phase 1: Foundation
- [ ] Task 1: Scaffold Next.js 15, TypeScript strict config, Vitest, `.env.example`, and `.gitignore`
- [ ] Task 2: Implement `lib/errors.ts`, `lib/config.ts`, `lib/schemas.ts`, `lib/limits.ts`, `lib/message.ts` with unit tests
- [ ] Task 3: Implement `lib/validators.ts`, `lib/youtube.ts`, `lib/http.ts` with unit tests

### Checkpoint: Foundation
- [ ] `npm run typecheck` and `npm test` pass all SRS 4.2 pure-logic vectors

### Phase 2: Models & API Routes
- [ ] Task 4: Implement `config/models.ts`, `lib/models/types.ts`, `lib/models/prompts.ts`, `lib/models/registry.ts`, and both adapters (`gemini`, `openai-compatible`)
- [ ] Task 5: Implement API routes (`capabilities`, `health`, `channel`, `upload/session`, `analyze`, `generate`, `post`) with `maxDuration` and route tests

### Checkpoint: Backend API
- [ ] Route tests cover malformed JSON retry, `GEN_NO_INPUT`, 429 retry, Discord length rejection, secret omission, and `Cache-Control: no-store`

### Phase 3: Frontend UI & Verification
- [ ] Task 6: Implement `app/layout.tsx`, `app/globals.css` (design tokens, responsive layout, focus rings, reduced motion, skeletons)
- [ ] Task 7: Implement modular UI components (`ReleasePanel`, `AnalysisPanel`, `CopyPanels`, `PostPanel`, `Toast`) and wire `app/page.tsx` with `AbortController`, client video checks, XHR upload progress, undo, compare, and keyboard accessibility
- [ ] Task 8: Run full verification (`typecheck`, `test`, `build`, secret scan of `.next` client bundle, and `README.md`)

### Checkpoint: Complete
- [ ] All acceptance checks pass, zero `any`, clean production build

## Risks and Mitigations
| Risk | Impact | Mitigation |
|------|--------|------------|
| Direct browser CORS upload to Gemini resumable URL (R-1) | High | Implement exact `X-Goog-Upload-*` headers per FR-VID-04; document verification step clearly in `README.md` |
| Vercel `maxDuration` limits for `/api/analyze` (90 s) (R-2) | Med | Declare `export const maxDuration = 90` and document plan limits in `README.md` |
| YouTube handle HTML markup changes (A-4) | Med | Implement all 3 fallbacks (canonical link, `externalId`, `channelId`) in `extractChannelId` |
| Node 26 / Next 15 / Zod compatibility | Low | Pin compatible versions and verify `typecheck`, `test`, and `build` immediately after scaffold |
