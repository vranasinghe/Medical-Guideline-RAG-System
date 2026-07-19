/**
 * Structure-aware text chunking.
 *
 * Naive fixed-width character splitting cuts sentences (and clinical facts) in
 * half, which hurts retrieval. Instead we:
 *   1. split on markdown headings / blank lines into semantic blocks,
 *   2. pack blocks into chunks up to a target size,
 *   3. add a sentence-level overlap between consecutive chunks for continuity.
 *
 * Sizes are measured in characters. We approximate tokens as chars/4 purely for
 * reporting. Pure + deterministic so it can be unit-tested.
 */

export interface Chunk {
  content: string;
  index: number;
  tokenCount: number;
}

export interface ChunkOptions {
  /** Target max characters per chunk. */
  maxChars?: number;
  /** Characters of trailing context repeated at the start of the next chunk. */
  overlapChars?: number;
}

const DEFAULTS: Required<ChunkOptions> = {
  maxChars: 1200,
  overlapChars: 200,
};

/** Split text into semantic blocks: heading lines start a new block. */
function splitIntoBlocks(text: string): string[] {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: string[] = [];
  let current: string[] = [];

  const flush = () => {
    const joined = current.join('\n').trim();
    if (joined) blocks.push(joined);
    current = [];
  };

  for (const line of lines) {
    const isHeading = /^#{1,6}\s/.test(line);
    const isBlank = line.trim() === '';
    if (isHeading) {
      flush();
      current.push(line);
    } else if (isBlank) {
      flush();
    } else {
      current.push(line);
    }
  }
  flush();
  return blocks;
}

/** Take the last `n` chars of `text`, snapped to a sentence/space boundary. */
function tailOverlap(text: string, n: number): string {
  if (text.length <= n) return text;
  const tail = text.slice(text.length - n);
  const boundary = tail.search(/[.!?]\s|\n/);
  return boundary === -1 ? tail : tail.slice(boundary + 1).trimStart();
}

export function chunkText(text: string, options: ChunkOptions = {}): Chunk[] {
  const { maxChars, overlapChars } = { ...DEFAULTS, ...options };
  const blocks = splitIntoBlocks(text);
  const chunks: string[] = [];
  let buffer = '';

  const push = () => {
    const trimmed = buffer.trim();
    if (trimmed) chunks.push(trimmed);
  };

  for (const block of blocks) {
    // A single oversized block: hard-split it on whitespace.
    if (block.length > maxChars) {
      push();
      buffer = '';
      let start = 0;
      while (start < block.length) {
        let end = Math.min(start + maxChars, block.length);
        if (end < block.length) {
          const space = block.lastIndexOf(' ', end);
          if (space > start) end = space;
        }
        chunks.push(block.slice(start, end).trim());
        start = end;
      }
      continue;
    }

    if (buffer.length + block.length + 2 > maxChars && buffer) {
      push();
      buffer = overlapChars > 0 ? tailOverlap(buffer, overlapChars) + '\n\n' : '';
    }
    buffer += (buffer ? '\n\n' : '') + block;
  }
  push();

  return chunks.map((content, index) => ({
    content,
    index,
    tokenCount: Math.ceil(content.length / 4),
  }));
}
