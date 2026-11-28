/**
 * Reciprocal Rank Fusion (RRF).
 *
 * Merges several ranked lists into one without needing their scores to be on
 * the same scale (cosine similarity and ts_rank are not comparable). Each item
 * earns `weight / (k + rank)` from every list it appears in, with rank 1-based;
 * items found by several retrievers rise to the top.
 *
 * Reference: Cormack, Clarke & Büttcher (2009), "Reciprocal Rank Fusion
 * outperforms Condorcet and individual Rank Learning Methods". k = 60 is the
 * value recommended there and works well without tuning.
 */

export const DEFAULT_RRF_K = 60;

export interface RankedList<T> {
  items: T[];
  weight?: number;
}

export interface FusedItem<T> {
  item: T;
  score: number;
  /** Indexes of the input lists this item appeared in. */
  foundIn: number[];
}

export function reciprocalRankFusion<T>(
  lists: RankedList<T>[],
  key: (item: T) => string | number,
  k: number = DEFAULT_RRF_K,
): FusedItem<T>[] {
  const fused = new Map<string | number, FusedItem<T>>();

  lists.forEach(({ items, weight = 1 }, listIndex) => {
    const seen = new Set<string | number>();
    items.forEach((item, rank) => {
      const id = key(item);
      if (seen.has(id)) return; // count only the best rank within a list
      seen.add(id);

      const contribution = weight / (k + rank + 1);
      const existing = fused.get(id);
      if (existing) {
        existing.score += contribution;
        existing.foundIn.push(listIndex);
      } else {
        fused.set(id, { item, score: contribution, foundIn: [listIndex] });
      }
    });
  });

  return [...fused.values()].sort((a, b) => b.score - a.score);
}
