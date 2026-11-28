# Configuration

Settings are read from `.env.local` through a validated helper, [`lib/env.ts`](../lib/env.ts). A
missing required value fails with a clear message. Start from the template:

```bash
cp .env.example .env.local
```

## Environment variables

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
> See [SECURITY.md](../SECURITY.md).

## Tuning retrieval

- **The assistant often says it has no information:** lower `RETRIEVAL_MIN_SIMILARITY` slightly, or
  add documents that cover the topic.
- **Irrelevant passages appear as keyword matches:** raise `HYBRID_KEYWORD_MIN_SIMILARITY` or lower
  `HYBRID_KEYWORD_WEIGHT`.
- **Comparing modes:** set `RETRIEVAL_MODE=vector` to disable keyword search, or run
  `npm run eval -- --mode=compare` to see both side by side.

Measure every change with `npm run eval`; see [Evaluation](../README.md#evaluation).

## Database setup

In the Supabase dashboard, open **SQL Editor** and run
[`supabase/schema.sql`](../supabase/schema.sql). It enables pgvector and creates:

- the `documents` table with an HNSW vector index and a GIN full-text index,
- row-level security on that table,
- the `match_documents` (vector) and `keyword_search` (full-text) functions.

### Upgrading a database created before hybrid search

Run this once in the SQL Editor, then re-run `supabase/schema.sql`:

```sql
drop index if exists documents_embedding_idx;
```

This replaces the old IVFFlat index with HNSW, adds the full-text column and `keyword_search`, and
enables row-level security. Stored chunks are kept. Until you upgrade, the app keeps working with
vector-only retrieval and logs a single warning.
