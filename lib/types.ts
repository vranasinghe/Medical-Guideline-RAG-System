/** Shared types between the chat API and the UI. */

export interface Citation {
  n: number; // 1-based citation number shown in the answer as [n]
  source: string;
  title: string | null;
  url: string | null;
  chunkIndex: number;
  similarity: number;
  content: string;
  /** Which retriever found this passage: vector, full-text, or both. */
  matchType?: 'semantic' | 'keyword' | 'hybrid';
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

/** NDJSON stream events emitted by /api/chat. */
export type StreamEvent =
  | { type: 'sources'; sources: Citation[] }
  | { type: 'token'; value: string }
  | { type: 'done' }
  | { type: 'error'; message: string };
