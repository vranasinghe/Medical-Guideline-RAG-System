/**
 * Minimal frontmatter parser for knowledge-base Markdown files.
 *
 *   ---
 *   title: Asthma
 *   url: https://medlineplus.gov/asthma.html
 *   ---
 *
 * Line endings are normalised first so files saved on Windows (CRLF) parse the
 * same as LF files. Pure, so it can be unit-tested.
 */

export interface ParsedDoc {
  title: string;
  url: string | null;
  body: string;
}

export function parseFrontmatter(raw: string, fallbackTitle: string): ParsedDoc {
  const text = raw.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const match = text.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
  if (!match) return { title: fallbackTitle, url: null, body: text.trim() };

  const meta: Record<string, string> = {};
  for (const line of match[1].split('\n')) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    meta[line.slice(0, idx).trim().toLowerCase()] = line
      .slice(idx + 1)
      .trim()
      .replace(/^["']|["']$/g, '');
  }

  return {
    title: meta.title || fallbackTitle,
    url: meta.url || null,
    body: text.slice(match[0].length).trim(),
  };
}
