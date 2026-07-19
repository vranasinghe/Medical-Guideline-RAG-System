/**
 * Retrieval: embed the question, run a cosine-similarity search in pgvector,
 * and return the surviving chunks (those above the similarity threshold).
 */

import { embedQuery } from './embeddings';
import { getSupabaseAdmin } from './supabase';
import { env } from './env';

export interface RetrievedChunk {
  id: number;
  source: string;
  title: string | null;
  url: string | null;
  chunk_index: number;
  content: string;
  similarity: number;
}

export interface RetrievalOptions {
  topK?: number;
  minSimilarity?: number;
}

export async function retrieve(
  question: string,
  options: RetrievalOptions = {},
): Promise<RetrievedChunk[]> {
  const topK = options.topK ?? env.retrieval.topK();
  const minSimilarity = options.minSimilarity ?? env.retrieval.minSimilarity();

  const queryEmbedding = await embedQuery(question);
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase.rpc('match_documents', {
    query_embedding: queryEmbedding,
    match_threshold: minSimilarity,
    match_count: topK,
  });

  if (error) {
    throw new Error(`Vector search failed: ${error.message}`);
  }
  return (data ?? []) as RetrievedChunk[];
}
