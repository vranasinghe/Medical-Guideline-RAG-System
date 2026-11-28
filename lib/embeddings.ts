/**
 * Text → vector embeddings via Google's Gemini embedding API (gemini-embedding-001, free tier).
 *
 * We call the REST endpoint directly (no SDK) to keep the serverless bundle
 * small and avoid pulling a heavy model into the Edge/Node runtime.
 *
 * `taskType` matters: Google embeds queries and documents differently, and
 * using the right type meaningfully improves retrieval quality.
 */

import { env } from './env';

type TaskType = 'RETRIEVAL_QUERY' | 'RETRIEVAL_DOCUMENT';

interface EmbedContentResponse {
  embedding?: { values: number[] };
  error?: { message: string };
}

async function embed(text: string, taskType: TaskType): Promise<number[]> {
  const model = env.google.embeddingModel();
  const apiKey = env.google.apiKey();
  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/` +
    `${model}:embedContent?key=${apiKey}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: `models/${model}`,
      content: { parts: [{ text }] },
      taskType,
      outputDimensionality: env.google.embeddingDim(),
    }),
  });

  const data = (await res.json()) as EmbedContentResponse;

  if (!res.ok || !data.embedding) {
    throw new Error(`Embedding failed (${res.status}): ${data.error?.message ?? 'unknown error'}`);
  }
  return data.embedding.values;
}

/** Embed a user query (optimised for the "query" side of retrieval). */
export function embedQuery(text: string): Promise<number[]> {
  return embed(text, 'RETRIEVAL_QUERY');
}

/** Embed a document chunk (optimised for the "document" side of retrieval). */
export function embedDocument(text: string): Promise<number[]> {
  return embed(text, 'RETRIEVAL_DOCUMENT');
}
