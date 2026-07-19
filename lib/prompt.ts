/**
 * Prompt construction for grounded, citation-first medical answers.
 *
 * Design choices that matter for a *medical* assistant:
 *   - The model is told to answer ONLY from the provided context.
 *   - If the context is insufficient, it must say so rather than guess.
 *   - Every claim must carry a [n] citation mapping to a numbered source.
 *   - A standing safety reminder: informational, not a substitute for a clinician.
 */

import type { RetrievedChunk } from './retrieval';

export const SYSTEM_PROMPT = `You are MedAssist, a careful medical information assistant.

Rules — follow them strictly:
1. Answer ONLY using the numbered CONTEXT passages provided by the user turn.
2. If the context does not contain the answer, reply: "I don't have information about that in my sources." Do NOT use outside knowledge or guess.
3. Cite every factual claim with a bracketed number matching the source, e.g. [1], [2]. You may cite multiple, e.g. [1][3].
4. Be concise and well-structured. Use short paragraphs, bullet lists, and bold key terms with markdown.
5. Never give a diagnosis, dosage instruction, or personal treatment plan. Present general, sourced information only.
6. Do not repeat the safety disclaimer in your answer — the interface shows it separately.`;

/** Turn retrieved chunks into a numbered context block for the prompt. */
export function buildContextBlock(chunks: RetrievedChunk[]): string {
  return chunks
    .map((c, i) => {
      const label = c.title || c.source;
      return `[${i + 1}] Source: ${label}\n${c.content}`;
    })
    .join('\n\n---\n\n');
}

/** The user-turn content: context + the actual question. */
export function buildUserPrompt(question: string, chunks: RetrievedChunk[]): string {
  if (chunks.length === 0) {
    return `CONTEXT: (none found)\n\nQUESTION: ${question}`;
  }
  return `CONTEXT:\n${buildContextBlock(chunks)}\n\nQUESTION: ${question}`;
}
