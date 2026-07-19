import { describe, it, expect } from 'vitest';
import { chunkText } from './chunk';

describe('chunkText', () => {
  it('returns a single chunk for short text', () => {
    const chunks = chunkText('A short medical note about asthma.');
    expect(chunks).toHaveLength(1);
    expect(chunks[0].index).toBe(0);
  });

  it('keeps every chunk within the configured max size (plus overlap)', () => {
    const text = Array.from({ length: 40 }, (_, i) => `Paragraph ${i} about a condition.`).join(
      '\n\n',
    );
    const chunks = chunkText(text, { maxChars: 300, overlapChars: 50 });
    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) {
      // Allow some slack for the prepended overlap.
      expect(c.content.length).toBeLessThanOrEqual(300 + 60);
    }
  });

  it('assigns sequential, zero-based indexes', () => {
    const text = Array.from({ length: 10 }, (_, i) => `Block number ${i}.`).join('\n\n');
    const chunks = chunkText(text, { maxChars: 40, overlapChars: 0 });
    chunks.forEach((c, i) => expect(c.index).toBe(i));
  });

  it('hard-splits a single oversized block', () => {
    const huge = 'word '.repeat(500); // ~2500 chars, no paragraph breaks
    const chunks = chunkText(huge, { maxChars: 400, overlapChars: 0 });
    expect(chunks.length).toBeGreaterThan(1);
  });

  it('starts a new chunk on markdown headings', () => {
    const text = '# Heading One\nBody one.\n\n# Heading Two\nBody two.';
    const chunks = chunkText(text, { maxChars: 25, overlapChars: 0 });
    expect(chunks.length).toBeGreaterThan(1);
  });
});
