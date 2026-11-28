<div align="center">

# MedAssist

### Citation-first medical knowledge assistant powered by Retrieval-Augmented Generation

Ask health questions in plain language and get answers drawn **only** from a curated, sourced
knowledge base. Every claim links back to the exact passage it came from.

[![CI](https://github.com/vranasinghe/Medical-Guideline-RAG-System/actions/workflows/ci.yml/badge.svg)](https://github.com/vranasinghe/Medical-Guideline-RAG-System/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-pgvector-3FCF8E?logo=supabase&logoColor=white)
![Node](https://img.shields.io/badge/node-%3E%3D20-339933?logo=node.js&logoColor=white)

[Features](#features) · [Architecture](#architecture) · [Quick start](#quick-start) ·
[Configuration](#configuration) · [API](#api-reference) · [Evaluation](#evaluating-retrieval) ·
[Contributing](#contributing)

</div>

> [!IMPORTANT]
> **For information only.** MedAssist shares general, sourced health information. It is **not** a
> substitute for professional medical advice, diagnosis or treatment. Always consult a qualified
> clinician about your own health.

---

## Table of contents

- [Overview](#overview)
- [Features](#features)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Security and reliability](#security-and-reliability)
- [How retrieval works](#how-retrieval-works)
- [API reference](#api-reference)
- [Knowledge base](#knowledge-base)
- [Evaluating retrieval](#evaluating-retrieval)
- [Testing and quality](#testing-and-quality)
- [Deployment](#deployment)
- [Troubleshooting](#troubleshooting)
- [Project structure](#project-structure)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License and sources](#license-and-sources)

## Overview

Most AI chatbots pass a question straight to a language model and trust whatever comes back. In
healthcare that isn't good enough. MedAssist is built around three rules:

1. **Answer only from trusted sources.** The model sees only passages retrieved from the knowledge
   base, and it is instructed to use nothing else.
2. **Show your work.** Every factual claim carries an inline `[n]` citation that opens the exact
   source passage and its similarity score.
3. **Know when to say "I don't know".** If no passage is relevant enough, the model says the sources
   don't cover the question instead of guessing.

To find the right passages, MedAssist combines **meaning-based search** (embeddings) with **exact
keyword search** (Postgres full-text), so both paraphrased questions and precise clinical terms are
matched.

## Features

|     | Feature                      | Details                                                                                                                                                             |
| --- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 🔀  | **Hybrid search**            | Keyword (Postgres full-text) and semantic (pgvector) search run in parallel and are merged with Reciprocal Rank Fusion, so exact terms like "A1C" are never missed. |
| 🔍  | **Grounded answers**         | Strict system prompt plus a similarity threshold: weak matches are dropped, and with no context the model declines.                                                 |
| 📎  | **Verifiable citations**     | Inline `[n]` markers open a source drawer showing the passage, title, link, similarity score and how it was found.                                                  |
| ⚡  | **Streaming responses**      | Sources arrive first, then answer tokens stream in over NDJSON for a fast first paint.                                                                              |
| 🧩  | **Structure-aware chunking** | Splits on headings and paragraphs with overlap so clinical facts aren't cut in half.                                                                                |
| 📊  | **Measured retrieval**       | Built-in eval harness reports Recall@k, MRR and average top-1 similarity.                                                                                           |
| 🛡️  | **Safety by design**         | No diagnoses, dosages or personal treatment plans; a disclaimer is always shown in the UI.                                                                          |
| 🔒  | **Production hardening**     | Request validation, per-IP rate limiting, row-level security, security headers, a health endpoint and cancelled generation on disconnect.                           |
| 🎨  | **Polished interface**       | Responsive Tailwind UI with Framer Motion animations, plus empty, loading and error states.                                                                         |

## Architecture

```mermaid
flowchart LR
    UI["Browser<br/>Chat UI"]

    subgraph Server["Next.js 15 · App Router"]
        API["POST /api/chat<br/>validate · rate-limit"]
        R["Hybrid retriever<br/>lib/retrieval.ts"]
        F["RRF fusion<br/>lib/fusion.ts"]
        P["Grounded prompt<br/>lib/prompt.ts"]
    end

    subgraph Services["External services"]
        EMB["Google Gemini<br/>gemini-embedding-001"]
        DB[("Supabase Postgres<br/>pgvector + full-text")]
        LLM["Groq<br/>Llama 3.3 70B"]
    end

    UI -- "question" --> API
    API --> R
    R -- "1 · embed query" --> EMB
    R -- "2 · vector + keyword search" --> DB
    DB -- "two ranked lists" --> F
    F -- "top-k chunks" --> P
    P -- "3 · stream completion" --> LLM
    LLM -- "tokens" --> API
    API -. "NDJSON: sources → tokens → done" .-> UI

    subgraph Offline["Offline · npm run ingest"]
        D["docs/*.md"] --> C["chunk"] --> E["embed"] --> DB
    end
```

**Request lifecycle**

1. The browser posts the conversation to `/api/chat`.
2. The latest question is embedded with Google's `RETRIEVAL_QUERY` task type.
3. **Hybrid retrieval:** `match_documents` (vector, above the similarity threshold) and `keyword_search`
   (full-text) run in parallel. Their rankings are merged with Reciprocal Rank Fusion and the top-k
   chunks are kept.
4. The retrieved chunks are sent to the client straight away as a `sources` event.
5. A numbered context block, the last few turns of history and the question go to Groq.
6. Answer tokens stream back as `token` events, followed by `done`.

## Tech stack

| Layer      | Technology                                                                                                 | Why                                                                           |
| ---------- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Framework  | [Next.js 15](https://nextjs.org) (App Router, TypeScript strict)                                           | UI and streaming API in a single deployable                                   |
| UI         | [Tailwind CSS](https://tailwindcss.com), [Framer Motion](https://www.framer.com/motion/), `react-markdown` | Responsive, animated, renders Markdown answers                                |
| Embeddings | [Google Gemini](https://ai.google.dev) `gemini-embedding-001` (768-dim)                                    | Free tier; separate query and document task types                             |
| Database   | [Supabase](https://supabase.com) Postgres + [pgvector](https://github.com/pgvector/pgvector)               | Managed Postgres: HNSW vector search, full-text search and row-level security |
| LLM        | [Groq](https://groq.com) · Llama 3.3 70B Versatile                                                         | Very fast streaming inference                                                 |
| Tooling    | Vitest, ESLint, Prettier, GitHub Actions                                                                   | Tests, linting, formatting and CI                                             |

## Quick start

### Prerequisites

| Requirement              | Where to get it                                                      |
| ------------------------ | -------------------------------------------------------------------- |
| Node.js 20 or newer      | [nodejs.org](https://nodejs.org) (`nvm use` reads `.nvmrc`)          |
| Groq API key             | [console.groq.com](https://console.groq.com) (free)                  |
| Google AI Studio API key | [aistudio.google.com](https://aistudio.google.com/app/apikey) (free) |
| Supabase project         | [supabase.com](https://supabase.com) (free tier)                     |

### 1. Clone and install

```bash
git clone https://github.com/vranasinghe/Medical-Guideline-RAG-System.git
cd Medical-Guideline-RAG-System
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env.local
```

Fill in `GROQ_API_KEY`, `GOOGLE_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL` and
`SUPABASE_SERVICE_ROLE_KEY`. All variables are described under [Configuration](#configuration).

### 3. Create the database schema

In the Supabase dashboard, open **SQL Editor** and run [`supabase/schema.sql`](supabase/schema.sql).
It enables `pgvector`, creates the `documents` table with an HNSW vector index, a full-text index and row-level
security, and defines the `match_documents` and `keyword_search` functions.

### 4. Ingest the knowledge base

```bash
npm run ingest
```

This parses every Markdown file in `docs/`, chunks and embeds it, and writes the vectors to
Supabase. It is safe to re-run: each document's old rows are replaced, never duplicated.

### 5. Start the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and ask something like
_"What are common triggers for asthma?"_

### 6. Check the setup (optional)

```bash
curl http://localhost:3000/api/health
```

`"status": "ok"` means every key is set and the database is reachable; the response also shows how
many chunks are stored. See [Troubleshooting](#troubleshooting) if it reports `degraded`.

### Upgrading an existing database

If you set up the database before hybrid search was added, run this once in the Supabase SQL
Editor, then re-run [`supabase/schema.sql`](supabase/schema.sql):

```sql
drop index if exists documents_embedding_idx;
```

This replaces the old IVFFlat index with HNSW, adds the full-text column and `keyword_search`, and
enables row-level security. Your stored chunks are kept. Until you upgrade, the app keeps working
with vector-only search.

## Configuration

All settings are read from `.env.local` through a validated helper in [`lib/env.ts`](lib/env.ts).
A missing required value fails loudly with a clear message.

| Variable                        | Required | Default                   | Description                                                       |
| ------------------------------- | :------: | ------------------------- | ----------------------------------------------------------------- |
| `GROQ_API_KEY`                  |    ✅    | —                         | Groq key used for answer generation                               |
| `GROQ_MODEL`                    |          | `llama-3.3-70b-versatile` | Groq chat model                                                   |
| `GOOGLE_API_KEY`                |    ✅    | —                         | Google AI Studio key used for embeddings                          |
| `EMBEDDING_MODEL`               |          | `gemini-embedding-001`    | Gemini embedding model                                            |
| `EMBEDDING_DIM`                 |          | `768`                     | Output dimensions; must match `vector(768)` in the schema         |
| `NEXT_PUBLIC_SUPABASE_URL`      |    ✅    | —                         | Your Supabase project URL                                         |
| `SUPABASE_SERVICE_ROLE_KEY`     |    ✅    | —                         | Service-role key, used **server-side only**                       |
| `RETRIEVAL_TOP_K`               |          | `5`                       | Maximum chunks retrieved per question                             |
| `RETRIEVAL_MIN_SIMILARITY`      |          | `0.35`                    | Minimum cosine similarity (0–1) for a chunk to be used            |
| `RETRIEVAL_MODE`                |          | `hybrid`                  | `hybrid` (keyword + vector) or `vector` only                      |
| `HYBRID_KEYWORD_WEIGHT`         |          | `1`                       | Weight of keyword results relative to vector results in fusion    |
| `HYBRID_KEYWORD_MIN_SIMILARITY` |          | `0.25`                    | Minimum cosine similarity for chunks found only by keyword search |
| `RATE_LIMIT_PER_MINUTE`         |          | `20`                      | Chat requests allowed per client IP per minute (`0` disables)     |

> [!WARNING]
> The Supabase service-role key bypasses row-level security. Never expose it to the browser or
> commit it. See [SECURITY.md](SECURITY.md).

## Security and reliability

| Protection                 | How                                                                                              |
| -------------------------- | ------------------------------------------------------------------------------------------------ |
| **Prompt-injection guard** | The API accepts only `user` and `assistant` roles, so a client can't send its own system prompt. |
| **Input limits**           | At most 20 messages, 8,000 characters per message and 2,000 for the question.                    |
| **Rate limiting**          | `RATE_LIMIT_PER_MINUTE` requests per IP (default 20); excess requests get `429` + `Retry-After`. |
| **Database access**        | Row-level security on `documents`; only the server-side service-role key can read or write it.   |
| **Error masking**          | Internal errors are logged on the server; users see a generic message.                           |
| **Cost control**           | Generation is cancelled when the user presses Stop or closes the tab.                            |
| **HTTP headers**           | `nosniff`, frame denial, strict referrer and permissions policies, HSTS, no `X-Powered-By`.      |

The rate limiter is in-memory, so on serverless platforms each instance counts separately. Use a
shared store such as Redis if you need a strict global limit.

## How retrieval works

| Stage      | File                                                                                 | What happens                                                                                                                                                |
| ---------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Chunk**  | [`lib/chunk.ts`](lib/chunk.ts)                                                       | Splits on Markdown headings and paragraphs into chunks of about 1,200 characters with 200 characters of overlap; oversized blocks are hard-split.           |
| **Embed**  | [`lib/embeddings.ts`](lib/embeddings.ts)                                             | Calls the Gemini REST API directly (no SDK) with `RETRIEVAL_DOCUMENT` for chunks and `RETRIEVAL_QUERY` for questions.                                       |
| **Search** | [`lib/retrieval.ts`](lib/retrieval.ts), [`supabase/schema.sql`](supabase/schema.sql) | Runs vector search (`match_documents`) and full-text search (`keyword_search`) in parallel. Falls back to vector-only if the database hasn't been upgraded. |
| **Fuse**   | [`lib/fusion.ts`](lib/fusion.ts)                                                     | Reciprocal Rank Fusion (k = 60) merges both rankings; chunks found by both rise to the top. Each citation is labelled semantic, keyword or both.            |
| **Prompt** | [`lib/prompt.ts`](lib/prompt.ts)                                                     | Builds a numbered context block and a strict system prompt: answer only from context, cite every claim, no diagnoses or dosages.                            |
| **Stream** | [`app/api/chat/route.ts`](app/api/chat/route.ts)                                     | Validates input, applies the rate limit, keeps the last 6 turns of history, streams NDJSON events, and cancels generation if the client disconnects.        |

## API reference

### `POST /api/chat`

**Request**

```json
{
  "messages": [{ "role": "user", "content": "How is type 2 diabetes diagnosed?" }]
}
```

`messages` is the full conversation. The last item is treated as the current question.

**Response**: `application/x-ndjson`, one JSON event per line:

| Event     | Shape                                          | When                                |
| --------- | ---------------------------------------------- | ----------------------------------- |
| `sources` | `{ "type": "sources", "sources": Citation[] }` | Once, before any tokens             |
| `token`   | `{ "type": "token", "value": "..." }`          | Repeatedly while the answer streams |
| `done`    | `{ "type": "done" }`                           | When the answer is complete         |
| `error`   | `{ "type": "error", "message": "..." }`        | If retrieval or generation fails    |

Each `Citation` includes `n`, `source`, `title`, `url`, `chunkIndex`, `similarity`, `content` and
`matchType` (`semantic`, `keyword` or `hybrid`).

**Validation and limits**

- Only `user` and `assistant` roles are accepted, so a client can't inject its own system prompt.
- At most 20 messages per request, 8,000 characters per message and 2,000 characters for the question.
- Invalid input returns `400`; exceeding the rate limit returns `429` with a `Retry-After` header.
- Internal errors are logged on the server and reported to the client as a generic message.

<details>
<summary>Example with curl</summary>

```bash
curl -N http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"What is a migraine aura?"}]}'
```

</details>

### `GET /api/health`

Returns `200` with `"status": "ok"` when every required environment variable is set and the vector store is reachable, otherwise `503` with `"status": "degraded"`. The response lists which settings are present (never their values) and how many chunks are stored, which makes it suitable for uptime monitors.

## Knowledge base

The bundled corpus covers five common conditions:

| Document                                             | Topic               |
| ---------------------------------------------------- | ------------------- |
| [`docs/asthma.md`](docs/asthma.md)                   | Asthma              |
| [`docs/hypertension.md`](docs/hypertension.md)       | High blood pressure |
| [`docs/influenza.md`](docs/influenza.md)             | Influenza (flu)     |
| [`docs/migraine.md`](docs/migraine.md)               | Migraine            |
| [`docs/type-2-diabetes.md`](docs/type-2-diabetes.md) | Type 2 diabetes     |

### Adding a document

1. Create a Markdown file in `docs/` with frontmatter that names and links the source:

   ```markdown
   ---
   title: Condition Name
   url: https://source.example/page
   ---

   # Condition Name

   ...content...
   ```

2. Add at least one labelled question for it to [`eval/questions.json`](eval/questions.json).
3. Run `npm run ingest`, then `npm run eval` to confirm it is retrieved.

## Evaluating retrieval

```bash
npm run eval
```

Runs every labelled question in [`eval/questions.json`](eval/questions.json) against the live
vector store and reports:

| Metric                   | Meaning                                                                            |
| ------------------------ | ---------------------------------------------------------------------------------- |
| **Recall@k**             | Share of questions whose expected document appears in the top-k results            |
| **MRR**                  | Mean reciprocal rank of the first correct document (1.0 means always ranked first) |
| **Avg top-1 similarity** | Average similarity of the best match, a rough confidence signal                    |

Compare retrieval modes side by side:

```bash
npm run eval -- --mode=compare   # vector vs hybrid, per question and overall
npm run eval -- --mode=vector    # vector search only
```

Run it before and after any change to chunking, embeddings or retrieval settings.

## Testing and quality

| Command                | Purpose                                                                                                                |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `npm test`             | Unit tests with Vitest (chunking, fusion, retrieval merging, prompts, validation, rate limiting, frontmatter, metrics) |
| `npm run typecheck`    | TypeScript in strict mode                                                                                              |
| `npm run lint`         | ESLint CLI with `next/core-web-vitals`                                                                                 |
| `npm run format:check` | Prettier formatting check (`npm run format` to fix)                                                                    |
| `npm run build`        | Production build                                                                                                       |

GitHub Actions runs lint, typecheck, tests and the build on every push to `main` and on every pull
request. Dependabot keeps dependencies up to date.

## Deployment

MedAssist deploys to [Vercel](https://vercel.com) without extra configuration.

1. Import the repository in Vercel.
2. Add the environment variables from [Configuration](#configuration) to the project settings.
3. Deploy.
4. Run `npm run ingest` locally against the same Supabase project so the vector store is populated.

The chat route uses the Node.js runtime, so any platform that runs Next.js on Node works. Point
your uptime monitor at `/api/health`; it returns `503` when configuration or the database is broken.

## Troubleshooting

| Symptom                                           | Fix                                                                                                          |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `Missing environment variable: …`                 | Copy `.env.example` to `.env.local` and fill in the four required keys.                                      |
| `/api/health` shows `"database": { "ok": false }` | Check `NEXT_PUBLIC_SUPABASE_URL` and the service-role key, and that `supabase/schema.sql` has been run.      |
| Health check shows `"chunks": 0`                  | Run `npm run ingest`.                                                                                        |
| Log says `keyword_search() not found`             | The database predates hybrid search. See [Upgrading an existing database](#upgrading-an-existing-database).  |
| Assistant often says it has no information        | Lower `RETRIEVAL_MIN_SIMILARITY` slightly, or add documents that cover the topic. Check with `npm run eval`. |
| Irrelevant passages appear as keyword matches     | Raise `HYBRID_KEYWORD_MIN_SIMILARITY` or lower `HYBRID_KEYWORD_WEIGHT`.                                      |
| `Too many requests`                               | You hit the rate limit. Wait a minute, or raise `RATE_LIMIT_PER_MINUTE`.                                     |
| Titles missing on Windows-ingested docs           | Re-run `npm run ingest` (older versions mis-read Windows line endings).                                      |

## Project structure

```text
.
├── app/
│   ├── api/chat/route.ts   # Streaming RAG endpoint (NDJSON)
│   ├── api/health/route.ts # Health and configuration check
│   ├── error.tsx           # Error boundary
│   ├── not-found.tsx       # 404 page
│   ├── layout.tsx
│   ├── page.tsx
│   └── globals.css
├── components/             # ChatApp, Message, SourceDrawer, Composer, EmptyState, TypingDots
├── lib/
│   ├── *.test.ts           # Vitest unit tests
│   ├── chunk.ts            # Structure-aware chunking
│   ├── embeddings.ts       # Gemini embeddings (REST)
│   ├── retrieval.ts        # Hybrid retrieval (vector + full-text)
│   ├── fusion.ts           # Reciprocal Rank Fusion
│   ├── validation.ts       # Chat request validation
│   ├── rateLimit.ts        # Per-IP rate limiter
│   ├── frontmatter.ts      # Document frontmatter parser
│   ├── metrics.ts          # Recall@k / MRR calculations
│   ├── prompt.ts           # Grounded, citation-first prompt
│   ├── groq.ts             # Groq streaming client
│   ├── supabase.ts         # Server-side Supabase client
│   ├── env.ts              # Validated environment access
│   ├── useChat.ts          # Client streaming hook
│   └── types.ts            # Shared API / UI types
├── scripts/
│   ├── ingest.ts           # docs → chunks → embeddings → pgvector
│   └── eval.ts             # Retrieval quality report
├── supabase/schema.sql     # Table, HNSW + full-text indexes, RLS, search functions
├── docs/                   # Medical knowledge base (Markdown)
├── eval/questions.json     # Labelled retrieval test set
└── .github/                # CI, Dependabot, issue and PR templates
```

## Roadmap

- [x] Hybrid search (keyword + vector) with Reciprocal Rank Fusion
- [ ] Cross-encoder re-ranking of fused results
- [ ] Larger knowledge base with more conditions and sources
- [ ] Answer-quality evaluation (faithfulness and citation accuracy)
- [x] Input validation and per-IP rate limiting for the chat API
- [ ] Shared rate-limit store (for example Redis) for multi-instance deployments
- [x] Migrate from `next lint` to the ESLint CLI ahead of Next.js 16

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) for setup, required checks
and commit conventions, and follow the [Code of Conduct](CODE_OF_CONDUCT.md). Release history is in
[CHANGELOG.md](CHANGELOG.md).

Found a security issue? Please report it privately as described in [SECURITY.md](SECURITY.md).

## License and sources

The code is released under the [MIT License](LICENSE).

The bundled documents are original summaries of public-domain health information from
[MedlinePlus](https://medlineplus.gov) (U.S. National Library of Medicine), included for
demonstration purposes only.

<div align="center">

<sub>Built with Next.js, Supabase, Google Gemini and Groq.</sub>

</div>
