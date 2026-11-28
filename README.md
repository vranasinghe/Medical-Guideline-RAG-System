# MedAssist — RAG-Powered Medical Knowledge Assistant

[![CI](https://github.com/vranasinghe/Medical-Guideline-RAG-System/actions/workflows/ci.yml/badge.svg)](https://github.com/vranasinghe/Medical-Guideline-RAG-System/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Node](https://img.shields.io/badge/node-%3E%3D20-339933?logo=node.js&logoColor=white)

A citation-first chat assistant that answers medical questions **strictly from a curated document set** using Retrieval-Augmented Generation. Built to demonstrate a production-shaped RAG pipeline — embeddings, vector search, grounded prompting, streaming — behind a polished, animated interface rather than a bare chatbot.

> ⚕️ **Informational only.** MedAssist presents general, sourced health information and is **not** a substitute for professional medical advice, diagnosis, or treatment.

---

## Why this project

Most "AI chatbot" demos just proxy a model. This one shows the parts that actually matter for trustworthy AI products:

- **Grounded answers** — the model may only use retrieved passages; if the sources don't cover a question, it says so instead of hallucinating.
- **Verifiable citations** — every answer carries inline `[n]` markers; click one to open the exact retrieved passage and its similarity score.
- **Measured retrieval** — a small eval harness reports Recall@k and MRR so retrieval quality is a number, not a vibe.
- **Streaming UX** — answers render token-by-token with source chips, loading, empty, and error states.

## Architecture

```
                    ┌─────────────────────────────────────────────┐
   Browser          │  Next.js (App Router, TypeScript)           │
  ┌────────┐  POST  │  ┌────────────┐   1. embed query  ┌───────┐ │
  │ Chat UI│──────► │  │ /api/chat  │──────────────────►│Google │ │
  │ Framer │ NDJSON │  │  route     │   (text-embedding)│ embed │ │
  │ Motion │◄────── │  │            │                   └───────┘ │
  └────────┘ stream │  │            │   2. vector search┌───────┐ │
                    │  │            │──────────────────►│Supabase│ │
                    │  │            │   (pgvector RPC)  │pgvector│ │
                    │  │            │◄───── top-k chunks └───────┘ │
                    │  │            │   3. grounded prompt         │
                    │  │            │   4. stream answer ┌───────┐ │
                    │  │            │──────────────────►│ Groq  │ │
                    │  └────────────┘   (Llama 3.3 70b) └───────┘ │
                    └─────────────────────────────────────────────┘

  Offline:  docs/*.md ──chunk──embed──► Supabase pgvector   (npm run ingest)
```

### Stack

| Layer        | Choice                            | Why                                                       |
| ------------ | --------------------------------- | --------------------------------------------------------- |
| Framework    | **Next.js 15** (App Router, TS)   | UI + API in one deployable, streaming routes              |
| UI           | **Tailwind CSS + Framer Motion**  | Polished, animated, responsive                            |
| Embeddings   | **Google `gemini-embedding-001`** | Free tier, 768-dim output, task-aware (query vs document) |
| Vector store | **Supabase Postgres + pgvector**  | Managed, free tier, cosine ANN search                     |
| LLM          | **Groq — Llama 3.3 70B**          | Fast, free streaming inference                            |

## Retrieval pipeline

1. **Chunking** (`lib/chunk.ts`) — structure-aware splitting on headings/paragraphs with sentence-level overlap, so clinical facts aren't cut in half.
2. **Embedding** (`lib/embeddings.ts`) — documents and queries are embedded with the correct `taskType`, which measurably improves matching.
3. **Search** (`lib/retrieval.ts` + `supabase/schema.sql`) — a `match_documents` SQL function returns top-k chunks above a cosine-similarity threshold. Below threshold ⇒ no context ⇒ the model declines.
4. **Grounded prompt** (`lib/prompt.ts`) — numbered context block + strict "answer only from context, cite everything" system prompt.
5. **Stream** (`app/api/chat/route.ts`) — sources are sent first as an NDJSON event, then answer tokens stream in.

## Getting started

### Prerequisites

- Node.js 20+ (see `.nvmrc`)
- A free [Groq API key](https://console.groq.com)
- A free [Google AI Studio API key](https://aistudio.google.com/app/apikey) (for embeddings)
- A free [Supabase](https://supabase.com) project

### 1. Install

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env.local
# then fill in GROQ_API_KEY, GOOGLE_API_KEY, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
```

### 3. Create the database schema

In the Supabase dashboard → **SQL Editor**, run the contents of [`supabase/schema.sql`](supabase/schema.sql). This enables `pgvector`, creates the `documents` table, and defines the `match_documents` search function.

### 4. Ingest the documents

```bash
npm run ingest
```

Parses every file in `docs/`, chunks + embeds it, and upserts to pgvector. Re-running is idempotent.

### 5. Run

```bash
npm run dev
# http://localhost:3000
```

## Evaluating retrieval

```bash
npm run eval
```

Runs the labelled questions in `eval/questions.json` and reports **Recall@k**, **MRR**, and average top-1 similarity. Add your own Q→source pairs to grow the test set.

## Adding your own documents

Drop a Markdown file into `docs/` with optional frontmatter, then re-ingest:

```markdown
---
title: Condition Name
url: https://source.example/page
---

# Condition Name

...content...
```

```bash
npm run ingest
```

## Scripts

| Command                           | Description                         |
| --------------------------------- | ----------------------------------- |
| `npm run dev`                     | Start the dev server                |
| `npm run build` / `start`         | Production build / serve            |
| `npm run ingest`                  | Chunk + embed `docs/` into pgvector |
| `npm run eval`                    | Retrieval quality report            |
| `npm run test`                    | Unit tests (Vitest)                 |
| `npm run typecheck`               | TypeScript check                    |
| `npm run lint`                    | ESLint                              |
| `npm run format` / `format:check` | Prettier write / check              |

## Deployment (Vercel)

1. Push to GitHub.
2. Import the repo in Vercel.
3. Add the same env vars from `.env.local` in the Vercel project settings.
4. Deploy. (Run `npm run ingest` locally against the same Supabase project so the store is populated.)

## Project structure

```
app/
  api/chat/route.ts   # streaming RAG endpoint (NDJSON)
  layout.tsx  page.tsx  globals.css
components/            # ChatApp, Message, SourceDrawer, Composer, EmptyState…
lib/
  chunk.ts            # structure-aware chunking (+ tests)
  embeddings.ts       # Google gemini-embedding-001
  retrieval.ts        # pgvector similarity search
  prompt.ts           # grounded, citation-first prompt
  groq.ts  supabase.ts  env.ts  useChat.ts  types.ts
scripts/
  ingest.ts  eval.ts
supabase/schema.sql   # pgvector table + match_documents()
docs/                 # the medical knowledge base (Markdown)
eval/questions.json   # labelled retrieval test set
.github/              # CI workflow, Dependabot, issue & PR templates
```

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup, checks and commit conventions, and see [CHANGELOG.md](CHANGELOG.md) for release history. Report security issues privately as described in [SECURITY.md](SECURITY.md).

## Sources & licensing

The bundled documents are original summaries of public-domain health information from **MedlinePlus (U.S. National Library of Medicine)**, provided for demonstration only. Code is released under the [MIT License](LICENSE).
