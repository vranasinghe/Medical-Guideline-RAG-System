import { describe, it, expect } from 'vitest';
import { fuseResults, type RetrievedChunk } from './retrieval';

const row = (id: number, similarity: number): RetrievedChunk => ({
  id,
  source: `doc-${id}.md`,
  title: null,
  url: null,
  chunk_index: 0,
  content: `chunk ${id}`,
  similarity,
});
const kw = (id: number, similarity: number) => ({ ...row(id, similarity), keyword_rank: 0.1 });

const opts = { topK: 5, keywordMinSimilarity: 0.25, keywordWeight: 1 };

describe('fuseResults', () => {
  it('labels each chunk by the retriever(s) that found it', () => {
    const fused = fuseResults([row(1, 0.8), row(2, 0.7)], [kw(2, 0.7), kw(3, 0.4)], opts);
    const byId = Object.fromEntries(fused.map((c) => [c.id, c.match_type]));
    expect(byId).toEqual({ 1: 'semantic', 2: 'hybrid', 3: 'keyword' });
    expect(fused[0].id).toBe(2); // found by both → ranked first
  });

  it('drops keyword-only hits below the semantic floor', () => {
    const fused = fuseResults([row(1, 0.8)], [kw(9, 0.1)], opts);
    expect(fused.map((c) => c.id)).toEqual([1]);
  });

  it('keeps a weak keyword hit if semantic search also found it', () => {
    // Semantic rows already passed match_threshold in SQL; the keyword floor
    // only applies to the keyword list, so the semantic copy survives.
    const fused = fuseResults([row(4, 0.36)], [kw(4, 0.1)], opts);
    expect(fused).toHaveLength(1);
    expect(fused[0].match_type).toBe('semantic');
  });

  it('respects topK and attaches fused scores', () => {
    const semantic = Array.from({ length: 8 }, (_, i) => row(i + 1, 0.9 - i * 0.05));
    const fused = fuseResults(semantic, [], { ...opts, topK: 3 });
    expect(fused).toHaveLength(3);
    expect(fused.every((c) => typeof c.score === 'number' && c.score > 0)).toBe(true);
  });

  it('returns nothing when neither retriever finds anything', () => {
    expect(fuseResults([], [], opts)).toEqual([]);
  });
});
