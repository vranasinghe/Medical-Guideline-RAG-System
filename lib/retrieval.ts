/**
 * Retrieval: find the passages that best ground an answer.
 *
 * Two modes (RETRIEVAL_MODE):
 *   - "hybrid" (default): run semantic search (pgvector, match_documents) and
 *     keyword search (Postgres full-text, keyword_search) in parallel, then
 *     merge them with Reciprocal Rank Fusion. Semantic search understands
 *     paraphrases; keyword search catches exact terms ("A1C", "spirometry")
 *     that embeddings can blur.
 *   - "vector": semantic search only.
 *
 * If the database hasn't been upgraded with keyword_search yet, hybrid mode
 * falls back to vector search and logs a warning once.
 */

import { embedQuery } from './embeddings';
import { getSupabaseAdmin } from './supabase';
import { reciprocalRankFusion } from './fusion';
import { env, type RetrievalMode } from './env';

export type MatchType = 'semantic' | 'keyword' | 'hybrid';

export interface RetrievedChunk {
  id: number;
  source: string;
  title: string | null;
  url: string | null;
  chunk_index: number;
  content: string;
  /** Cosine similarity between the question and this chunk (0–1). */
  similarity: number;
  /** Which retriever(s) found this chunk. */
  match_type?: MatchType;
  /** Fused RRF score (hybrid mode only). */
  score?: number;
}

export interface RetrievalOptions {
  topK?: number;
  minSimilarity?: number;
  mode?: RetrievalMode;
}

interface KeywordRow extends RetrievedChunk {
  keyword_rank: number;
}

/** How many candidates each retriever contributes before fusion. */
const candidatePool = (topK: number) => Math.max(topK * 4, 20);

let warnedMissingKeywordSearch = false;

function isMissingFunction(error: { code?: string; message: string }): boolean {
  // PGRST202 = PostgREST couldn't find the function; 42883 = undefined_function.
  return (
    error.code === 'PGRST202' ||
    error.code === '42883' ||
    /could not find the function|does not exist/i.test(error.message)
  );
}

/**
 * Merge semantic and keyword results. Keyword-only hits must still clear a
 * (looser) semantic floor, so a question that shares one incidental word with
 * the corpus doesn't drag in unrelated context.
 */
export function fuseResults(
  semantic: RetrievedChunk[],
  keyword: KeywordRow[],
  opts: { topK: number; keywordMinSimilarity: number; keywordWeight: number },
): RetrievedChunk[] {
  const eligibleKeyword = keyword.filter((row) => row.similarity >= opts.keywordMinSimilarity);

  return reciprocalRankFusion<RetrievedChunk>(
    [
      { items: semantic, weight: 1 },
      { items: eligibleKeyword, weight: opts.keywordWeight },
    ],
    (chunk) => chunk.id,
  )
    .slice(0, opts.topK)
    .map(({ item, score, foundIn }) => ({
      id: item.id,
      source: item.source,
      title: item.title,
      url: item.url,
      chunk_index: item.chunk_index,
      content: item.content,
      similarity: item.similarity,
      score,
      match_type: foundIn.length > 1 ? 'hybrid' : foundIn[0] === 0 ? 'semantic' : 'keyword',
    }));
}

export async function retrieve(
  question: string,
  options: RetrievalOptions = {},
): Promise<RetrievedChunk[]> {
  const topK = options.topK ?? env.retrieval.topK();
  const minSimilarity = options.minSimilarity ?? env.retrieval.minSimilarity();
  const mode = options.mode ?? env.retrieval.mode();

  const queryEmbedding = await embedQuery(question);
  const supabase = getSupabaseAdmin();

  const semanticSearch = (count: number) =>
    supabase.rpc('match_documents', {
      query_embedding: queryEmbedding,
      match_threshold: minSimilarity,
      match_count: count,
    });

  if (mode === 'vector') {
    const { data, error } = await semanticSearch(topK);
    if (error) throw new Error(`Vector search failed: ${error.message}`);
    return ((data ?? []) as RetrievedChunk[]).map((c) => ({ ...c, match_type: 'semantic' }));
  }

  const pool = candidatePool(topK);
  const [semantic, keyword] = await Promise.all([
    semanticSearch(pool),
    supabase.rpc('keyword_search', {
      query_text: question,
      query_embedding: queryEmbedding,
      match_count: pool,
    }),
  ]);

  if (semantic.error) throw new Error(`Vector search failed: ${semantic.error.message}`);
  const semanticRows = (semantic.data ?? []) as RetrievedChunk[];

  if (keyword.error) {
    if (!isMissingFunction(keyword.error)) {
      throw new Error(`Keyword search failed: ${keyword.error.message}`);
    }
    if (!warnedMissingKeywordSearch) {
      warnedMissingKeywordSearch = true;
      console.warn(
        '[retrieval] keyword_search() not found — falling back to vector search. ' +
          'Re-run supabase/schema.sql to enable hybrid search.',
      );
    }
    return semanticRows.slice(0, topK).map((c) => ({ ...c, match_type: 'semantic' }));
  }

  return fuseResults(semanticRows, (keyword.data ?? []) as KeywordRow[], {
    topK,
    keywordMinSimilarity: env.retrieval.keywordMinSimilarity(),
    keywordWeight: env.retrieval.keywordWeight(),
  });
}
