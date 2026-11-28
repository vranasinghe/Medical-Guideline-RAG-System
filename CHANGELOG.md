# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- **Hybrid search:** Postgres full-text search (`keyword_search`, GIN-indexed generated column)
  runs alongside vector search and the results are merged with Reciprocal Rank Fusion
  (`lib/fusion.ts`). Exact terms such as "A1C" or "spirometry" are matched reliably.
- `RETRIEVAL_MODE` (`hybrid` | `vector`), `HYBRID_KEYWORD_WEIGHT` and
  `HYBRID_KEYWORD_MIN_SIMILARITY` settings.
- Source drawer shows how each passage was found (meaning, keywords, or both).
- `npm run eval -- --mode=compare` prints vector vs hybrid results side by side.
- Three keyword-heavy questions in the eval set; unit tests for fusion and result merging.

### Upgrade notes

- Re-run `supabase/schema.sql` to add the full-text column, index and `keyword_search`
  function. Until then, hybrid mode falls back to vector search and logs a warning.

## [1.2.0] - 2026-11-28

### Added

- Request validation for `/api/chat`: only `user`/`assistant` roles, bounded message count and length.
- Per-IP rate limiting (`RATE_LIMIT_PER_MINUTE`, default 20) with `429` + `Retry-After`.
- `GET /api/health` endpoint reporting configuration and vector-store status.
- Security headers (`nosniff`, frame denial, referrer and permissions policies, HSTS).
- Error boundary and 404 page.
- Unit tests for prompts, validation, rate limiting, frontmatter parsing and eval metrics (33 tests).
- Recommended VS Code extensions.

### Changed

- Vector index switched from IVFFlat to HNSW, which works well on small or new tables.
- Row-level security enabled on `documents` so the public anon key can't read or change it.
- Groq generation is cancelled when the client disconnects or presses Stop.
- Internal errors are logged server-side and shown to users as a generic message.
- Ingest embeds all chunks before replacing a document's rows, so a failure never half-deletes it.
- Eval reports `Recall@k` using the configured `RETRIEVAL_TOP_K` instead of a hard-coded 5.
- Linting runs through the ESLint CLI instead of the deprecated `next lint`.

### Fixed

- Frontmatter in documents saved with Windows (CRLF) line endings is now parsed correctly.

### Upgrade notes

- Existing databases: run `drop index if exists documents_embedding_idx;` in the Supabase SQL
  Editor, then re-run `supabase/schema.sql` to create the HNSW index and enable RLS.
- Re-run `npm run ingest` if your documents were ingested from a Windows checkout.

## [1.1.0] - 2026-11-28

### Added

- MIT `LICENSE`, contributing guide, security policy and code of conduct.
- GitHub Actions CI (lint, typecheck, test, build), Dependabot, and issue/PR templates.
- `.editorconfig`, `.gitattributes`, `.nvmrc`, Prettier config and `format` scripts.

### Changed

- Default embedding model is now `gemini-embedding-001`, matching `.env.example`
  (Google has retired `text-embedding-004`).

## [1.0.0] - 2026-11-28

### Added

- First release: Next.js RAG chat with pgvector retrieval, Groq streaming, inline citations
  and a retrieval eval harness.
