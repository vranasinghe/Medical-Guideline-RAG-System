# Architecture

## Request lifecycle

1. The browser sends the conversation to `/api/chat`, which validates it and applies the rate limit.
2. The question is embedded with Gemini using the `RETRIEVAL_QUERY` task type.
3. Vector search (`match_documents`) and full-text search (`keyword_search`) run in parallel.
4. Reciprocal Rank Fusion merges the two rankings and keeps the top-k chunks.
5. The chunks are sent to the browser immediately as a `sources` event.
6. A numbered context block, recent history and the question are sent to Groq.
7. Answer tokens stream back as `token` events, followed by `done`.

## Retrieval pipeline

| Stage      | File                                                                                       | What happens                                                                                                                     |
| ---------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| **Chunk**  | [`lib/chunk.ts`](../lib/chunk.ts)                                                          | Splits on Markdown headings and paragraphs into chunks of about 1,200 characters with 200 characters of overlap.                 |
| **Embed**  | [`lib/embeddings.ts`](../lib/embeddings.ts)                                                | Calls the Gemini REST API with `RETRIEVAL_DOCUMENT` for chunks and `RETRIEVAL_QUERY` for questions.                              |
| **Search** | [`lib/retrieval.ts`](../lib/retrieval.ts), [`supabase/schema.sql`](../supabase/schema.sql) | Runs vector and full-text search in parallel; falls back to vector-only if the database hasn't been upgraded.                    |
| **Fuse**   | [`lib/fusion.ts`](../lib/fusion.ts)                                                        | Reciprocal Rank Fusion (k = 60) merges both rankings; keyword-only hits must still pass a looser semantic floor.                 |
| **Prompt** | [`lib/prompt.ts`](../lib/prompt.ts)                                                        | Builds a numbered context block and a strict system prompt: answer only from context, cite every claim, no diagnoses or dosages. |
| **Stream** | [`app/api/chat/route.ts`](../app/api/chat/route.ts)                                        | Keeps the last 6 turns of history, streams NDJSON events and cancels generation if the client disconnects.                       |

## Design decisions

| Decision                                       | Rationale                                                                                                                                                                                    |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Hybrid search with Reciprocal Rank Fusion**  | Embeddings capture meaning but can blur exact terms; full-text search is the opposite. RRF merges rankings without needing comparable scores, and items found by both retrievers rise first. |
| **HNSW vector index**                          | Unlike IVFFlat, HNSW needs no training data, so recall stays high on a small or freshly loaded table.                                                                                        |
| **Similarity threshold before generation**     | If nothing relevant is retrieved, the model receives no context and declines, rather than answering from its own training data.                                                              |
| **Sources streamed before the answer**         | Users see the evidence immediately, and citations in the streamed text resolve as soon as they appear.                                                                                       |
| **Embeddings via REST, not an SDK**            | Keeps the serverless bundle small and makes the task type explicit.                                                                                                                          |
| **Fusion and validation as pure functions**    | The ranking, merging and validation logic is unit-tested without a database or network.                                                                                                      |
| **Graceful fallback to vector-only retrieval** | A database that hasn't been upgraded keeps working; the app logs a single warning instead of failing.                                                                                        |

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

## Project structure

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
├── docs/                     Knowledge base (Markdown, ingested)
├── documentation/            Project guides (this folder)
├── eval/questions.json       Labelled evaluation set
└── .github/                  CI, Dependabot, templates, assets
```
