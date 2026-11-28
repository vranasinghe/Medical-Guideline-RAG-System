/**
 * Retrieval metrics used by the eval harness. Pure, so they can be unit-tested.
 */

export interface RetrievalMetrics {
  total: number;
  hits: number;
  /** Fraction of questions whose expected source appears in the results (0–1). */
  recall: number;
  /** Mean reciprocal rank of the first correct source (0–1). */
  mrr: number;
  /** Average similarity of the top-ranked chunk (0–1). */
  avgTopSimilarity: number;
}

export interface EvalOutcome {
  /** 0-based rank of the first correct source, or -1 if it was not retrieved. */
  rank: number;
  /** Similarity of the top result, or 0 if nothing was retrieved. */
  topSimilarity: number;
}

export function computeMetrics(outcomes: EvalOutcome[]): RetrievalMetrics {
  const total = outcomes.length;
  if (total === 0) return { total: 0, hits: 0, recall: 0, mrr: 0, avgTopSimilarity: 0 };

  let hits = 0;
  let reciprocalSum = 0;
  let topSimSum = 0;
  for (const { rank, topSimilarity } of outcomes) {
    if (rank >= 0) {
      hits += 1;
      reciprocalSum += 1 / (rank + 1);
    }
    topSimSum += topSimilarity;
  }

  return {
    total,
    hits,
    recall: hits / total,
    mrr: reciprocalSum / total,
    avgTopSimilarity: topSimSum / total,
  };
}
