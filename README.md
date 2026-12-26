# Noema

An open-source, reading-desk AI English tutor for intermediate learners (especially Indonesian speakers). Noema prompts learners to think first—using hints, explanations, sentence mining, syntax trees, and FSRS spaced repetition—rather than silently rewriting their work.

## Stack

- **Fullstack framework:** TanStack Start (file-based routes + `createServerFn`) + TypeScript (strict)
- **Database:** PostgreSQL (Supabase-ready) + Drizzle ORM
- **Spaced repetition:** Deterministic FSRS via `ts-fsrs`
- **AI Gateway:** Provider-agnostic (DeepSeek, Google Gemini, OpenAI, OpenRouter, Anthropic Claude, or any OpenAI-compatible local/custom endpoint such as Ollama) with Bring Your Own Key (BYOK) in Settings
- **UI & motion:** Tailwind CSS v4, shadcn/ui (Radix), Motion (`motion/react`), `lucide-react`, Zod, TanStack Query

## Quick start

```bash
bun install
cp .env.example .env.local
bun run dev
```

Open `http://localhost:3000`.

## Database & Auth setup (Supabase or any PostgreSQL)

1. Put your PostgreSQL connection string in `.env.local` as `DATABASE_URL` (for Supabase, copy the **Session** or **Transaction Pooler** URI from **Dashboard → Connect**).
2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local` to enable **Supabase Auth (Email + Password)** with per-user `user_id` isolation. Visitors who haven't signed in can still study in Guest mode using local browser storage.
3. Push the schema (or run the SQL migration in [drizzle/0000_noema_init.sql](file:///home/marchel/Coding/ts/noema/drizzle/0000_noema_init.sql)):

```bash
bun run db:push
```

All tables in `public` have Row Level Security (RLS) enabled in the SQL migration so the Supabase Data API cannot expose rows publicly, while TanStack Start server functions access Postgres securely on the server.

> If `DATABASE_URL` is not reachable yet, Noema gracefully falls back to browser localStorage so you can explore the app immediately.

## AI Provider setup (Open-source BYOK + OpenRouter OAuth)

- Open **Settings → AI Provider & API Key (BYOK)** in the web app.
- Either click **Connect with OpenRouter** (official OAuth PKCE login — no manual key copying needed), or manually enter your own key for **DeepSeek**, **Google Gemini**, **OpenAI**, **OpenRouter**, **Anthropic Claude**, or **Custom / Local (Ollama, Groq, LM Studio)**.
- Choose where your API key is stored:
  - **This browser only (`localStorage`):** never written to any database.
  - **Account cloud (encrypted in Postgres):** encrypted at rest on the server with **AES-256-GCM** using `AI_KEY_ENCRYPTION_SECRET` so it syncs across browsers/devices without ever returning plaintext keys to the client.
- Self-hosters may optionally set `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, and `AI_BASE_URL` in `.env.local` instead.

## Architecture overview

- [src/db/schema.ts](file:///home/marchel/Coding/ts/noema/src/db/schema.ts) & [src/db/index.ts](file:///home/marchel/Coding/ts/noema/src/db/index.ts) — Drizzle schema (`learning_items`, `review_states`, `journal_entries`, `grammar_analyses`, `grammar_tree_analyses`, `user_errors`) and pooled `pg` client.
- [src/server/ai/provider.ts](file:///home/marchel/Coding/ts/noema/src/server/ai/provider.ts) & [src/server/ai/prompts.ts](file:///home/marchel/Coding/ts/noema/src/server/ai/prompts.ts) — Provider-agnostic AI gateway with Zod validation, 35s timeout, and a bounded single repair retry on malformed JSON.
- [src/server/fsrs.ts](file:///home/marchel/Coding/ts/noema/src/server/fsrs.ts) — Deterministic FSRS review scheduler (`ts-fsrs`).
- [src/server/functions.ts](file:///home/marchel/Coding/ts/noema/src/server/functions.ts) — TanStack Start Server Functions powering every screen.
- [src/lib/api/](file:///home/marchel/Coding/ts/noema/src/lib/api/index.ts) — Zod-validated client facade calling Server Functions (or optional external REST backend via `VITE_API_BASE_URL`).

## Production build

```bash
bun run build
```
