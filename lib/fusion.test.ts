import { describe, it, expect } from 'vitest';
import { reciprocalRankFusion, DEFAULT_RRF_K } from './fusion';

const ids = (xs: { item: string }[]) => xs.map((x) => x.item);
const self = (x: string) => x;

describe('reciprocalRankFusion', () => {
  it('ranks items found by both lists above items found by one', () => {
    const fused = reciprocalRankFusion([{ items: ['a', 'b', 'c'] }, { items: ['c', 'd'] }], self);
    expect(ids(fused)[0]).toBe('c');
    expect(fused[0].foundIn).toEqual([0, 1]);
  });

  it('scores each appearance as weight / (k + rank)', () => {
    const [top] = reciprocalRankFusion([{ items: ['x'] }, { items: ['x'], weight: 2 }], self);
    expect(top.score).toBeCloseTo(1 / (DEFAULT_RRF_K + 1) + 2 / (DEFAULT_RRF_K + 1));
  });

  it('lets weights shift the balance between lists', () => {
    const lists = (w: number) => [
      { items: ['semantic-top', 'shared'] },
      { items: ['keyword-top', 'shared'], weight: w },
    ];
    const rank = (w: number, id: string) => ids(reciprocalRankFusion(lists(w), self)).indexOf(id);
    // Heavy keyword weight: the keyword list's top item beats the semantic list's top item.
    expect(rank(3, 'keyword-top')).toBeLessThan(rank(3, 'semantic-top'));
    // Light keyword weight: the semantic top item wins that comparison instead.
    expect(rank(0.5, 'semantic-top')).toBeLessThan(rank(0.5, 'keyword-top'));
    // Agreement between lists still wins overall.
    expect(rank(1, 'shared')).toBe(0);
  });

  it('counts duplicates within one list only once, at their best rank', () => {
    const [top] = reciprocalRankFusion([{ items: ['a', 'a', 'a'] }], self);
    expect(top.score).toBeCloseTo(1 / (DEFAULT_RRF_K + 1));
    expect(top.foundIn).toEqual([0]);
  });

  it('handles empty input', () => {
    expect(reciprocalRankFusion([{ items: [] }, { items: [] }], self)).toEqual([]);
  });
});
