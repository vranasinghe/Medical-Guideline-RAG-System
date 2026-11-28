import { describe, it, expect } from 'vitest';
import { computeMetrics } from './metrics';

describe('computeMetrics', () => {
  it('computes recall, MRR and average top similarity', () => {
    const m = computeMetrics([
      { rank: 0, topSimilarity: 0.8 }, // hit at rank 1 → RR 1
      { rank: 1, topSimilarity: 0.6 }, // hit at rank 2 → RR 0.5
      { rank: -1, topSimilarity: 0.4 }, // miss → RR 0
      { rank: -1, topSimilarity: 0 }, // nothing retrieved
    ]);
    expect(m.total).toBe(4);
    expect(m.hits).toBe(2);
    expect(m.recall).toBeCloseTo(0.5);
    expect(m.mrr).toBeCloseTo(0.375);
    expect(m.avgTopSimilarity).toBeCloseTo(0.45);
  });

  it('returns zeros for an empty set instead of NaN', () => {
    expect(computeMetrics([])).toEqual({
      total: 0,
      hits: 0,
      recall: 0,
      mrr: 0,
      avgTopSimilarity: 0,
    });
  });
});
