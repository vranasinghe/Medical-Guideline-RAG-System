import { describe, it, expect } from 'vitest';
import { parseFrontmatter } from './frontmatter';

describe('parseFrontmatter', () => {
  it('reads title and url and strips the block from the body', () => {
    const raw =
      '---\ntitle: Asthma\nurl: https://medlineplus.gov/asthma.html\n---\n\n# Asthma\nBody.';
    expect(parseFrontmatter(raw, 'fallback')).toEqual({
      title: 'Asthma',
      url: 'https://medlineplus.gov/asthma.html',
      body: '# Asthma\nBody.',
    });
  });

  it('handles Windows CRLF line endings', () => {
    const raw =
      '---\r\ntitle: Migraine\r\nurl: https://example.org\r\n---\r\n\r\n# Migraine\r\nText.';
    const doc = parseFrontmatter(raw, 'fallback');
    expect(doc.title).toBe('Migraine');
    expect(doc.url).toBe('https://example.org');
    expect(doc.body).toBe('# Migraine\nText.');
  });

  it('keeps colons inside values (URLs) intact', () => {
    const doc = parseFrontmatter('---\nurl: https://a.b/c?d=e:f\n---\nx', 'f');
    expect(doc.url).toBe('https://a.b/c?d=e:f');
  });

  it('strips a UTF-8 BOM and surrounding quotes', () => {
    const doc = parseFrontmatter('﻿---\ntitle: "Influenza"\n---\nx', 'f');
    expect(doc.title).toBe('Influenza');
  });

  it('falls back when there is no frontmatter', () => {
    expect(parseFrontmatter('# Just content\n', 'hypertension')).toEqual({
      title: 'hypertension',
      url: null,
      body: '# Just content',
    });
  });
});
