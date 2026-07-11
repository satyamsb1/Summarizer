# MeetNotes AI Walkthrough

MeetNotes AI is a full-stack meeting-notes summarizer in progress. The goal is to take raw notes or transcripts, turn them into a structured summary, and eventually persist that data with auth, history, exports, and AI-powered analysis.

This document explains what is already built, what the codebase currently contains, how to run it locally, and what is still pending.

## What I built so far

### Client

The client is no longer the default Vite starter. It now has a branded product shell in [client/src/App.tsx](client/src/App.tsx) and custom styling in [client/src/App.css](client/src/App.css) and [client/src/index.css](client/src/index.css).

Current client behavior:

- A landing-style hero section that explains the product.
- A meeting-notes input workspace.
- Support for loading a plain text transcript from a `.txt` file.
- A live word counter for the notes currently in the editor.
- A submit button that posts notes to the backend summarization endpoint.
- An output area that is ready to display:
  - meeting summary
  - action items
  - decisions
  - open questions
- A sidebar with a workflow checklist and recent-summary preview cards.
- A Vite dev proxy in [client/vite.config.ts](client/vite.config.ts) so `/api` requests forward to the local backend during development.

The client currently uses hard-coded starter notes so the screen is not empty on first load. That makes it easier to test the layout and API flow before the real data pipeline is finished.

### Server

The server was added from an empty entry point into a working Express app under [server/src/index.ts](server/src/index.ts).

Current server behavior:

- `GET /api/health` returns a simple `ok` response with a timestamp.
- `POST /api/summarize` accepts a JSON body with `text` and returns a structured summary object.
- Basic security and infrastructure middleware are in place:
  - `helmet`
  - `cors`
  - `express.json()`
  - `express-rate-limit`
- There is a reusable error handler in [server/src/middleware/errorHandler.ts](server/src/middleware/errorHandler.ts).
- Summary generation now uses the Claude API in [server/src/services/claudeService.ts](server/src/services/claudeService.ts) when `ANTHROPIC_API_KEY` is set, and falls back to a local heuristic in [server/src/services/summarizer.ts](server/src/services/summarizer.ts) when it is not. This keeps local dev running without a key while enabling real AI summarization in any environment that has one.

The server now has its own package manifest and TypeScript config in [server/package.json](server/package.json) and [server/tsconfig.json](server/tsconfig.json).

### Supporting files and structure

I also added the minimal route and type scaffolding needed to keep the backend organized:

- [server/src/routes/health.ts](server/src/routes/health.ts)
- [server/src/routes/summarize.ts](server/src/routes/summarize.ts)
- [server/src/types/index.ts](server/src/types/index.ts)

## What I came across while building it

The architecture note in [MeetingNotesSummarizer_Architecture.txt](MeetingNotesSummarizer_Architecture.txt) is detailed and still useful as the target design. It describes a much larger product than what exists right now:

- React frontend with router, query state, auth, history, and exports.
- Express backend with Claude, Supabase auth, file parsing, and persistence.
- Database tables for profiles and summaries.
- A structured JSON contract for the summarization output.

When I inspected the repo, I found that:

- The client was still the default Vite counter template.
- The server entry file was empty.
- There was no root README at the workspace level.
- The client already had dependencies for Supabase, React Query, Axios, and React Router, but they were not wired into any app flow yet.

That meant the first useful base was to turn the repo into something that actually runs end-to-end locally, even if the real AI and database integrations are still pending.

## Local run instructions

### Client

From `client/`:

```bash
npm install
npm run dev
```

The client build already passes with `npm run build`.

### Server

From `server/`:

```bash
npm install

npm run dev
```

The backend currently listens on port `3001` by default and exposes `/api/health` and `/api/summarize`. Without a key in `.env`, summarization still works via the local heuristic fallback.

### Local development flow

With both apps running:

- The client sends summarize requests to `/api/summarize`.
- Vite proxies those requests to `http://localhost:3001`.
- The backend returns a structured response that matches the shape the UI expects.

## Current implementation details

### Client output model

The UI expects a response containing:

- `id`
- `title`
- `summary`
- `action_items`
- `decisions`
- `open_questions`
- `word_count`
- `created_at`

That shape is aligned with the architecture note and is already used in the frontend render logic.

### Server summarization logic

The server now has two summarization paths and picks one per request:

1. **Claude (primary).** When `ANTHROPIC_API_KEY` is set, the notes are sent to
   `claude-haiku-4-5` via the official `@anthropic-ai/sdk`. The request uses
   structured outputs (`output_config.format` with a JSON schema) so the model
   is forced to return exactly the shape the client renders — summary, action
   items with optional owner/deadline, decisions, and open questions. This
   removes the fragile "parse free-form JSON out of the response" step.
2. **Local heuristic (fallback).** When no key is set — or if a Claude call
   fails — the deterministic heuristic in
   [server/src/services/summarizer.ts](server/src/services/summarizer.ts) runs
   instead, so the app never returns an empty response in local dev. It splits
   notes into sentences, takes the first few as the summary, and pattern-matches
   action/decision/open-question language.

## What is still pending

Email/password auth with Supabase is now built: the client has a login/signup
screen and session handling ([client/src/components/Login.tsx](client/src/components/Login.tsx),
[client/src/lib/supabaseClient.ts](client/src/lib/supabaseClient.ts)), and the
backend verifies the Supabase JWT on `POST /api/summarize` via
[server/src/middleware/authMiddleware.ts](server/src/middleware/authMiddleware.ts).
When the Supabase env vars are absent, both sides degrade gracefully (the UI
runs unauthenticated and the API stays open) so setup is incremental.

Per-user history is now built: each summary is saved to a Supabase `summaries`
table (schema in [server/supabase-schema.sql](server/supabase-schema.sql)) scoped
to the authenticated user, listed via `GET /api/summaries`, and shown in the
sidebar. Clicking an entry reloads it into the output panel. Each result can be
copied or downloaded as a `.txt` file. Titles are now generated from the meeting
content by Claude rather than copied from the first line.

The following parts of the target product are not built yet:

- Google OAuth login (only email/password is wired so far).
- Real file parsing for `.pdf` uploads.
- A dedicated summary-detail page / route (history currently loads in place).
- Support for multiline transcript uploads beyond plain text.
- Axios and React Query wiring for the frontend API layer.
- Shared TypeScript types across client and server.
- Export features such as copy-to-clipboard or `.txt` download.
- A proper app router and authenticated public/home flow.
- Production deployment configuration for Vercel and Railway.

## Suggested next implementation slice

The core AI summarization is now wired. The most valuable next steps are the
persistence and auth layers from the architecture doc:

1. Server-side file parsing for `.txt` and `.pdf` uploads (multer + pdf-parse).
2. Supabase project setup, `profiles`/`summaries` tables, and RLS policies.
3. Save each generated summary into Supabase.
4. History retrieval endpoints (`GET /api/summaries`), connected to the client.
5. Supabase Google OAuth login and a JWT auth middleware on the backend.

## File map

- [client/src/App.tsx](client/src/App.tsx)
- [client/src/App.css](client/src/App.css)
- [client/src/index.css](client/src/index.css)
- [client/vite.config.ts](client/vite.config.ts)
- [server/src/index.ts](server/src/index.ts)
- [server/src/services/claudeService.ts](server/src/services/claudeService.ts)
- [server/src/services/summarizer.ts](server/src/services/summarizer.ts)
- [server/src/routes/summarize.ts](server/src/routes/summarize.ts)
- [server/src/routes/health.ts](server/src/routes/health.ts)

## Status summary

The project now has a real base:

- a usable frontend shell
- a functioning backend API with genuine Claude-powered summarization (and a heuristic fallback)
- a matching request/response contract
- local build validation for both client and server

What it does not yet have is the auth/database/history workflow from the architecture document. That is the main remaining gap.
