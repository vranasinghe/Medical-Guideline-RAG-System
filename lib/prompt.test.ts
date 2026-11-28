import { describe, it, expect } from 'vitest';
import { SYSTEM_PROMPT, buildContextBlock, buildUserPrompt } from './prompt';
import type { RetrievedChunk } from './retrieval';

const chunk = (over: Partial<RetrievedChunk>): RetrievedChunk => ({
  id: 1,
  source: 'asthma.md',
  title: 'Asthma',
  url: null,
  chunk_index: 0,
  content: 'Asthma narrows the airways.',
  similarity: 0.8,
  ...over,
});

describe('prompt', () => {
  it('numbers context passages from 1 and labels them by title', () => {
    const block = buildContextBlock([
      chunk({}),
      chunk({ id: 2, title: null, source: 'flu.md', content: 'Flu spreads by droplets.' }),
    ]);
    expect(block).toContain('[1] Source: Asthma\nAsthma narrows the airways.');
    expect(block).toContain('[2] Source: flu.md\nFlu spreads by droplets.');
  });

  it('marks the context as empty when nothing was retrieved', () => {
    expect(buildUserPrompt('What is gout?', [])).toBe(
      'CONTEXT: (none found)\n\nQUESTION: What is gout?',
    );
  });

  it('puts the question after the context', () => {
    const prompt = buildUserPrompt('What is asthma?', [chunk({})]);
    expect(prompt.startsWith('CONTEXT:\n[1]')).toBe(true);
    expect(prompt.endsWith('QUESTION: What is asthma?')).toBe(true);
  });

  it('keeps the grounding and safety rules in the system prompt', () => {
    expect(SYSTEM_PROMPT).toMatch(/ONLY using the numbered CONTEXT/);
    expect(SYSTEM_PROMPT).toMatch(/I don't have information about that in my sources/);
    expect(SYSTEM_PROMPT).toMatch(/Never give a diagnosis/);
  });
});
