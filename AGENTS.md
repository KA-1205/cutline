# Cutline — Agent Rules

Source of truth: [Cutline Software Requirements Specification.md](./Cutline%20Software%20Requirements%20Specification.md)

## Tech Stack
- Next.js 15 (App Router), React 19, TypeScript (`strict: true`), Node 20+
- Runtime dependencies only: `next`, `react`, `react-dom`, `zod` (DC-03)
- Dev dependencies only: `typescript`, `vitest`, `@types/node`, `@types/react`, `@types/react-dom` (DC-03)
- Plain CSS in `app/globals.css` (no Tailwind, no CSS framework, no state library, no UI kit)

## Commands
- Dev: `npm run dev`
- Build: `npm run build`
- Start: `npm run start`
- Test: `npm test` (Vitest)
- Typecheck: `npm run typecheck` (`tsc --noEmit`)

## Architecture & Folder Layout (DC-04)
- `app/page.tsx`, `app/layout.tsx`, `app/globals.css`
- `app/api/{capabilities,health,channel,upload/session,analyze,generate,post}/route.ts`
- `components/` — UI components (light theme only, no moon/anime imagery)
- `config/models.ts` — model profiles and role assignments (`gemini-flash` default)
- `lib/{config,schemas,limits,validators,message,youtube,http,errors}.ts`
- `lib/models/{types,prompts,registry}.ts`
- `lib/models/adapters/{gemini,openai-compatible}.ts`
- `tests/` — Vitest unit and route tests

## Coding Conventions
- Cite requirement IDs (e.g., `FR-CHN-08`, `SEC-03`) in code comments and tests.
- Zero `any` (MNT-01). Validate all external and route inputs with Zod.
- All character lengths are Unicode **code points** (`Array.from(text).length`), never UTF-16 `.length`.
- Pure modules (`limits`, `validators`, `message`, `youtube` parsers, `config.validateConfig`) have NO I/O (DC-05).
- Define `PRODUCT_NAME` in exactly one place: `lib/config.ts` (MNT-03).
- All API responses return `Cache-Control: no-store` (SEC-08) and use `{ error: { code, message } }` with exact Appendix C wording.
- Every outbound server HTTP call goes through `lib/http.ts` (`safeFetch`) with strict host allowlist and explicit timeout (SEC-03, REL-01).
- Never persist user state: no cookies, no `localStorage`, no database, no server storage (FR-EDT-08).

## Security Boundaries
- Never prefix secrets with `NEXT_PUBLIC_` (SEC-01).
- Never return raw provider errors, keys, webhook URLs, or bot tokens to the client or logs (SEC-01, FR-CFG-04).
- Reject request bodies > 100 KB on all API routes (SEC-06).
- Accept upload `fileUri` only with prefix `https://generativelanguage.googleapis.com/v1beta/files/` (SEC-07).
- Discord webhooks must be HTTPS on `discord.com` or `discordapp.com` matching `/api/webhooks/{digits}/{token}` and send `allowed_mentions: { parse: [] }` (SEC-04, SEC-05).
- Telegram `sendMessage` must NOT set `parse_mode` (SI-5, FR-PST-04).

## Scope Discipline
- Build exactly what the SRS specifies: no accounts, no database, no history, no model picker in UI, no dark theme, no Python, no rate limiting, no extra providers.
- Before declaring done: `npm run typecheck`, `npm test`, and `npm run build` must all pass.
