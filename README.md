<div align="center">

<img src=".github/assets/logo.svg" alt="MedAssist logo" width="88" height="88"/>

# MedAssist

**A citation-first medical knowledge assistant built on hybrid Retrieval-Augmented Generation.**

Answers health questions strictly from a curated, sourced knowledge base,
and links every claim to the exact passage it came from.

[![CI](https://github.com/vranasinghe/Medical-Guideline-RAG-System/actions/workflows/ci.yml/badge.svg)](https://github.com/vranasinghe/Medical-Guideline-RAG-System/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-pgvector-3FCF8E?logo=supabase&logoColor=white)
![Node](https://img.shields.io/badge/node-%3E%3D20-339933?logo=node.js&logoColor=white)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

[Quick start](#quick-start) · [Architecture](#architecture) · [Design decisions](#design-decisions) ·
[Configuration](#configuration) · [API](#api-reference) · [Evaluation](#evaluation)

<br/>

<img src=".github/assets/screenshot-answer.png" alt="MedAssist answering a question about asthma triggers with inline citations and a source list" width="900"/>

<sub>Every claim carries a numbered citation; click it to open the exact source passage.</sub>

</div>

<br/>

> [!IMPORTANT]
> **For information only.** MedAssist shares general, sourced health information. It is not a
> substitute for professional medical advice, diagnosis or treatment. Always consult a qualified
> clinician about your own health.

## Contents

- [Overview](#overview)
- [Highlights](#highlights)
- [Architecture](#architecture)
- [Design decisions](#design-decisions)
- [Tech stack](#tech-stack)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Security and reliability](#security-and-reliability)
- [API reference](#api-reference)
- [Knowledge base](#knowledge-base)
- [Evaluation](#evaluation)
- [Development](#development)
- [Deployment](#deployment)
- [Troubleshooting](#troubleshooting)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License and acknowledgements](#license-and-acknowledgements)

## Overview

Most AI chatbots pass a question straight to a language model and trust whatever comes back. In
healthcare that isn't good enough. MedAssist follows three rules:

1. **Answer only from trusted sources.** The model sees only passages retrieved from the knowledge
   base and is instructed to use nothing else.
2. **Show the evidence.** Every factual claim carries an inline `[n]` citation that opens the exact
   source passage.
3. **Say "I don't know" when it doesn't.** If no passage is relevant enough, the assistant says its
   sources don't cover the question instead of guessing.

## Highlights

- **Hybrid retrieval.** Semantic search (pgvector) and exact keyword search (Postgres full-text) run
  in parallel and are merged with Reciprocal Rank Fusion, so paraphrased questions and precise
  clinical terms such as "A1C" are both matched.
- **Verifiable citations.** A source drawer shows each passage with its document, link, similarity
  score and whether it was found by meaning, keywords or both.
- **Grounded by design.** A strict system prompt and a similarity threshold keep answers inside the
  sources; no diagnoses, dosages or personal treatment plans.
- **Streaming responses.** Sources arrive first, then the answer streams token by token over NDJSON.
- **Measured quality.** A built-in evaluation harness reports Recall@k and MRR, and compares vector
  against hybrid retrieval question by question.
- **Production hardening.** Request validation, per-IP rate limiting, row-level security, security
  headers, a health endpoint and cancelled generation when the client disconnects.
- **Engineering hygiene.** Strict TypeScript, 43 unit tests, ESLint, Prettier, CI on every push and
  automated dependency updates.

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

1. The browser sends the conversation to `/api/chat`, which validates it and applies the rate limit.
2. The question is embedded with Gemini using the `RETRIEVAL_QUERY` task type.
3. Vector search (`match_documents`) and full-text search (`keyword_search`) run in parallel.
4. Reciprocal Rank Fusion merges the two rankings and keeps the top-k chunks.
5. The chunks are sent to the browser immediately as a `sources` event.
6. A numbered context block, recent history and the question are sent to Groq.
7. Answer tokens stream back as `token` events, followed by `done`.

## Design decisions

| Decision                                       | Rationale                                                                                                                                                                                    |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Hybrid search with Reciprocal Rank Fusion**  | Embeddings capture meaning but can blur exact terms; full-text search is the opposite. RRF merges rankings without needing comparable scores, and items found by both retrievers rise first. |
| **HNSW vector index**                          | Unlike IVFFlat, HNSW needs no training data, so recall stays high on a small or freshly loaded table.                                                                                        |
| **Similarity threshold before generation**     | If nothing relevant is retrieved, the model receives no context and declines, rather than answering from its own training data.                                                              |
| **Sources streamed before the answer**         | Users see the evidence immediately, and citations in the streamed text resolve as soon as they appear.                                                                                       |
| **Embeddings via REST, not an SDK**            | Keeps the serverless bundle small and makes the task type (`RETRIEVAL_QUERY` vs `RETRIEVAL_DOCUMENT`) explicit.                                                                              |
| **Fusion and validation as pure functions**    | The ranking, merging and validation logic is unit-tested without a database or network.                                                                                                      |
| **Graceful fallback to vector-only retrieval** | A database that hasn't been upgraded keeps working; the app logs a single warning instead of failing.                                                                                        |

## Tech stack

| Layer      | Technology                                                                                                 | Purpose                                                  |
| ---------- | ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Framework  | [Next.js 15](https://nextjs.org) (App Router), TypeScript (strict)                                         | UI and streaming API in a single deployable              |
| UI         | [Tailwind CSS](https://tailwindcss.com), [Framer Motion](https://www.framer.com/motion/), `react-markdown` | Responsive, animated interface with Markdown answers     |
| Embeddings | [Google Gemini](https://ai.google.dev) `gemini-embedding-001` (768 dimensions)                             | Separate query and document task types                   |
| Database   | [Supabase](https://supabase.com) Postgres, [pgvector](https://github.com/pgvector/pgvector)                | HNSW vector search, full-text search, row-level security |
| LLM        | [Groq](https://groq.com), Llama 3.3 70B Versatile                                                          | Low-latency streaming generation                         |
| Quality    | Vitest, ESLint, Prettier, GitHub Actions, Dependabot                                                       | Tests, linting, formatting, CI and dependency updates    |

## Quick start

**Prerequisites:** Node.js 20+ and free accounts for [Groq](https://console.groq.com),
[Google AI Studio](https://aistudio.google.com/app/apikey) and [Supabase](https://supabase.com).

```bash
# 1. Clone and install
git clone https://github.com/vranasinghe/Medical-Guideline-RAG-System.git
cd Medical-Guideline-RAG-System
npm install

# 2. Configure environment variables (then fill in the four required keys)
cp .env.example .env.local
```

3. **Create the database.** In the Supabase dashboard, open **SQL Editor** and run
   [`supabase/schema.sql`](supabase/schema.sql). It enables pgvector and creates the `documents`
   table, its HNSW and full-text indexes, row-level security, and the `match_documents` and
   `keyword_search` functions.

```bash
# 4. Load the knowledge base (safe to re-run; documents are replaced, never duplicated)
npm run ingest

# 5. Start the app at http://localhost:3000
npm run dev

# 6. Optional: confirm keys and database are working
curl http://localhost:3000/api/health
```

Then ask something like _"What does the A1C test measure?"_

<details>
<summary><strong>Upgrading a database created before hybrid search</strong></summary>

<br/>

Run this once in the Supabase SQL Editor, then re-run [`supabase/schema.sql`](supabase/schema.sql):

```sql
drop index if exists documents_embedding_idx;
```

This replaces the old IVFFlat index with HNSW, adds the full-text column and `keyword_search`, and
enables row-level security. Stored chunks are kept. Until you upgrade, the app keeps working with
vector-only retrieval.

</details>

## Configuration

Settings are read from `.env.local` through a validated helper, [`lib/env.ts`](lib/env.ts). A
missing required value fails with a clear message.

| Variable                        | Required | Default                   | Description                                            |
| ------------------------------- | :------: | ------------------------- | ------------------------------------------------------ |
| `GROQ_API_KEY`                  |    ✓     |                           | Groq key for answer generation                         |
| `GOOGLE_API_KEY`                |    ✓     |                           | Google AI Studio key for embeddings                    |
| `NEXT_PUBLIC_SUPABASE_URL`      |    ✓     |                           | Supabase project URL                                   |
| `SUPABASE_SERVICE_ROLE_KEY`     |    ✓     |                           | Service-role key, used on the server only              |
| `GROQ_MODEL`                    |          | `llama-3.3-70b-versatile` | Groq chat model                                        |
| `EMBEDDING_MODEL`               |          | `gemini-embedding-001`    | Gemini embedding model                                 |
| `EMBEDDING_DIM`                 |          | `768`                     | Embedding size; must match `vector(768)` in the schema |
| `RETRIEVAL_MODE`                |          | `hybrid`                  | `hybrid` (keyword + vector) or `vector`                |
| `RETRIEVAL_TOP_K`               |          | `5`                       | Passages retrieved per question                        |
| `RETRIEVAL_MIN_SIMILARITY`      |          | `0.35`                    | Minimum cosine similarity for vector results           |
| `HYBRID_KEYWORD_WEIGHT`         |          | `1`                       | Weight of keyword results relative to vector results   |
| `HYBRID_KEYWORD_MIN_SIMILARITY` |          | `0.25`                    | Minimum cosine similarity for keyword-only results     |
| `RATE_LIMIT_PER_MINUTE`         |          | `20`                      | Chat requests per client IP per minute (`0` disables)  |

> [!WARNING]
> The service-role key bypasses row-level security. Never expose it to the browser or commit it.
> See [SECURITY.md](SECURITY.md).

## Security and reliability

| Concern             | Protection                                                                                     |
| ------------------- | ---------------------------------------------------------------------------------------------- |
| Prompt injection    | Only `user` and `assistant` roles are accepted; clients cannot supply a system prompt.         |
| Oversized requests  | At most 20 messages, 8,000 characters per message and 2,000 characters for the question.       |
| Abuse and cost      | Per-IP rate limiting (`429` with `Retry-After`); generation stops when the client disconnects. |
| Data access         | Row-level security on `documents`; only the server-side service-role key can read or write it. |
| Information leakage | Internal errors are logged on the server; clients receive a generic message.                   |
| Browser security    | `nosniff`, frame denial, strict referrer and permissions policies, HSTS, no `X-Powered-By`.    |
| Monitoring          | `GET /api/health` reports configuration and database status and returns `503` when degraded.   |

The rate limiter is in-memory, so each serverless instance counts separately. Use a shared store
such as Redis for a strict global limit.

## API reference

### `POST /api/chat`

```json
{ "messages": [{ "role": "user", "content": "How is type 2 diabetes diagnosed?" }] }
```

`messages` is the full conversation; the last item is the current question. The response is
`application/x-ndjson`, one event per line:

| Event     | Payload                                        | Sent                                |
| --------- | ---------------------------------------------- | ----------------------------------- |
| `sources` | `{ "type": "sources", "sources": Citation[] }` | Once, before any tokens             |
| `token`   | `{ "type": "token", "value": "..." }`          | Repeatedly while the answer streams |
| `done`    | `{ "type": "done" }`                           | When the answer is complete         |
| `error`   | `{ "type": "error", "message": "..." }`        | If retrieval or generation fails    |

<details>
<summary><strong>Citation fields, status codes and a curl example</strong></summary>

<br/>

Each `Citation` contains `n`, `source`, `title`, `url`, `chunkIndex`, `similarity`, `content` and
`matchType` (`semantic`, `keyword` or `hybrid`).

| Status | Meaning                                                   |
| ------ | --------------------------------------------------------- |
| `200`  | Stream started                                            |
| `400`  | Invalid JSON, invalid roles, or a request over the limits |
| `429`  | Rate limit exceeded; see the `Retry-After` header         |

```bash
curl -N http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"What is a migraine aura?"}]}'
```

</details>

### `GET /api/health`

Returns `200` with `"status": "ok"` when every required variable is set and the database is
reachable, otherwise `503` with `"status": "degraded"`. It lists which settings are present (never
their values) and how many chunks are stored.

## Knowledge base

The bundled corpus covers five conditions: [asthma](docs/asthma.md),
[hypertension](docs/hypertension.md), [influenza](docs/influenza.md), [migraine](docs/migraine.md)
and [type 2 diabetes](docs/type-2-diabetes.md).

**Adding a document**

1. Add a Markdown file to `docs/` with frontmatter naming and linking its source:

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

## Evaluation

```bash
npm run eval                     # current RETRIEVAL_MODE (default: hybrid)
npm run eval -- --mode=compare   # vector vs hybrid, per question and overall
npm run eval -- --mode=vector    # vector search only
```

The harness runs every labelled question in [`eval/questions.json`](eval/questions.json) against the
live database and reports:

| Metric                   | Meaning                                                                 |
| ------------------------ | ----------------------------------------------------------------------- |
| **Recall@k**             | Share of questions whose expected document appears in the top-k results |
| **MRR**                  | Mean reciprocal rank of the first correct document (1.0 = always first) |
| **Avg top-1 similarity** | Average similarity of the best match, a rough confidence signal         |

Run it before and after any change to chunking, embeddings or retrieval settings.

## Development

| Command             | Purpose                                         |
| ------------------- | ----------------------------------------------- |
| `npm run dev`       | Start the development server                    |
| `npm test`          | Run the unit tests (Vitest)                     |
| `npm run typecheck` | Type-check in strict mode                       |
| `npm run lint`      | Lint with ESLint                                |
| `npm run format`    | Format with Prettier (`format:check` to verify) |
| `npm run build`     | Create a production build                       |
| `npm run ingest`    | Chunk, embed and store the knowledge base       |
| `npm run eval`      | Measure retrieval quality                       |

GitHub Actions runs lint, type-check, tests and the build on every push to `main` and every pull
request.

<details>
<summary><strong>Project structure</strong></summary>

<br/>

```text
.
├── app/
│   ├── api/chat/route.ts     Streaming RAG endpoint (NDJSON)
│   ├── api/health/route.ts   Health and configuration check
│   ├── error.tsx             Error boundary
│   ├── not-found.tsx         404 page
│   └── layout.tsx, page.tsx, globals.css
├── components/               ChatApp, Message, SourceDrawer, Composer, EmptyState, TypingDots
├── lib/
│   ├── retrieval.ts          Hybrid retrieval (vector + full-text)
│   ├── fusion.ts             Reciprocal Rank Fusion
│   ├── chunk.ts              Structure-aware chunking
│   ├── embeddings.ts         Gemini embeddings (REST)
│   ├── prompt.ts             Grounded, citation-first prompt
│   ├── validation.ts         Chat request validation
│   ├── rateLimit.ts          Per-IP rate limiter
│   ├── frontmatter.ts        Document frontmatter parser
│   ├── metrics.ts            Recall@k and MRR
│   ├── groq.ts, supabase.ts  Service clients
│   ├── env.ts                Validated configuration
│   ├── useChat.ts, types.ts  Client streaming hook and shared types
│   └── *.test.ts             Unit tests
├── scripts/
│   ├── ingest.ts             docs → chunks → embeddings → database
│   └── eval.ts               Retrieval evaluation
├── supabase/schema.sql       Table, indexes, row-level security, search functions
├── docs/                     Knowledge base (Markdown)
├── eval/questions.json       Labelled evaluation set
└── .github/                  CI, Dependabot, templates, assets
```

</details>

## Deployment

MedAssist deploys to [Vercel](https://vercel.com) without extra configuration:

1. Import the repository in Vercel.
2. Add the environment variables from [Configuration](#configuration).
3. Deploy.
4. Run `npm run ingest` locally against the same Supabase project to populate it.

The chat route uses the Node.js runtime, so any host that runs Next.js on Node works. Point your
uptime monitor at `/api/health`.

## Troubleshooting

<details>
<summary><strong>Common problems and fixes</strong></summary>

<br/>

| Symptom                                          | Fix                                                                                                 |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| `Missing environment variable: …`                | Copy `.env.example` to `.env.local` and fill in the four required keys.                             |
| Health check shows `"database": { "ok": false }` | Check the Supabase URL and service-role key, and that `supabase/schema.sql` has been run.           |
| Health check shows `"chunks": 0`                 | Run `npm run ingest`.                                                                               |
| Log says `keyword_search() not found`            | The database predates hybrid search; see the upgrade steps under [Quick start](#quick-start).       |
| The assistant often has no information           | Lower `RETRIEVAL_MIN_SIMILARITY` slightly or add documents on the topic, then check `npm run eval`. |
| Irrelevant passages appear as keyword matches    | Raise `HYBRID_KEYWORD_MIN_SIMILARITY` or lower `HYBRID_KEYWORD_WEIGHT`.                             |
| `Too many requests`                              | Wait a minute or raise `RATE_LIMIT_PER_MINUTE`.                                                     |
| Missing titles on documents ingested on Windows  | Re-run `npm run ingest`; older versions mis-read Windows line endings.                              |

</details>

## Roadmap

- [x] Hybrid search with Reciprocal Rank Fusion
- [x] Request validation and per-IP rate limiting
- [ ] Cross-encoder re-ranking of fused results
- [ ] Follow-up question rewriting for multi-turn retrieval
- [ ] Answer-quality evaluation (faithfulness and citation accuracy)
- [ ] PDF and web-page ingestion
- [ ] Shared rate-limit store for multi-instance deployments

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup, required checks and
commit conventions, and follow the [Code of Conduct](CODE_OF_CONDUCT.md). Release history is in
[CHANGELOG.md](CHANGELOG.md). Please report security issues privately as described in
[SECURITY.md](SECURITY.md).

## License and acknowledgements

Released under the [MIT License](LICENSE).

The bundled documents are original summaries of public-domain health information from
[MedlinePlus](https://medlineplus.gov) (U.S. National Library of Medicine), included for
demonstration only. Built with [Next.js](https://nextjs.org), [Supabase](https://supabase.com),
[pgvector](https://github.com/pgvector/pgvector), [Google Gemini](https://ai.google.dev) and
[Groq](https://groq.com).
