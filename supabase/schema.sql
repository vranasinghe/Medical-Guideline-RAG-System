-- ─────────────────────────────────────────────────────────────
-- MedAssist RAG — Supabase / Postgres schema
-- Run this in the Supabase SQL editor once, before `npm run ingest`.
-- ─────────────────────────────────────────────────────────────

-- 1. Enable the pgvector extension.
create extension if not exists vector;

-- 2. Chunk store. One row per embedded text chunk.
--    embedding dimension (768) matches EMBEDDING_DIM (gemini-embedding-001 at 768).
create table if not exists documents (
  id          bigint generated always as identity primary key,
  source      text not null,          -- source doc filename / title
  title       text,                   -- human-readable document title
  url         text,                   -- optional link back to the original
  chunk_index int  not null,          -- position within the source doc
  content     text not null,          -- the chunk text
  token_count int,                    -- approx tokens (for debugging)
  embedding   vector(768) not null,
  created_at  timestamptz default now()
);

-- 3. Approximate-nearest-neighbour index for fast cosine search.
--    IVFFlat is a good default for small/medium corpora.
create index if not exists documents_embedding_idx
  on documents
  using ivfflat (embedding vector_cosine_ops)
  with (lists = 100);

-- Helpful for idempotent re-ingest (delete-by-source).
create index if not exists documents_source_idx on documents (source);

-- 4. Similarity search function.
--    Returns chunks whose cosine similarity >= match_threshold,
--    ordered most-similar first. Similarity = 1 - cosine_distance.
create or replace function match_documents (
  query_embedding vector(768),
  match_threshold float,
  match_count int
)
returns table (
  id          bigint,
  source      text,
  title       text,
  url         text,
  chunk_index int,
  content     text,
  similarity  float
)
language sql stable
as $$
  select
    documents.id,
    documents.source,
    documents.title,
    documents.url,
    documents.chunk_index,
    documents.content,
    1 - (documents.embedding <=> query_embedding) as similarity
  from documents
  where 1 - (documents.embedding <=> query_embedding) >= match_threshold
  order by documents.embedding <=> query_embedding
  limit match_count;
$$;
