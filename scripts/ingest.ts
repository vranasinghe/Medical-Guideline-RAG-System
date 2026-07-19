/**
 * Ingest pipeline: docs/*.md  →  parse  →  chunk  →  embed  →  upsert pgvector.
 *
 * Run with:  npm run ingest
 *
 * Idempotent: re-running deletes a document's existing rows before re-inserting,
 * so editing a doc and re-ingesting keeps the store consistent (no duplicates).
 *
 * Each doc may start with a simple frontmatter block:
 *   ---
 *   title: Asthma
 *   url: https://medlineplus.gov/asthma.html
 *   ---
 */

import nextEnv from '@next/env';
const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());
import { readFileSync, readdirSync } from 'node:fs';
import { join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { chunkText } from '../lib/chunk';
import { embedDocument } from '../lib/embeddings';
import { getSupabaseAdmin } from '../lib/supabase';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DOCS_DIR = join(__dirname, '..', 'docs');

interface ParsedDoc {
  title: string;
  url: string | null;
  body: string;
}

function parseFrontmatter(raw: string, fallbackTitle: string): ParsedDoc {
  const match = raw.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!match) return { title: fallbackTitle, url: null, body: raw.trim() };

  const meta: Record<string, string> = {};
  for (const line of match[1].split('\n')) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    meta[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }
  return {
    title: meta.title || fallbackTitle,
    url: meta.url || null,
    body: raw.slice(match[0].length).trim(),
  };
}

async function ingestFile(supabase: ReturnType<typeof getSupabaseAdmin>, file: string) {
  const source = basename(file);
  const raw = readFileSync(join(DOCS_DIR, file), 'utf-8');
  const { title, url, body } = parseFrontmatter(raw, source.replace(/\.md$/, ''));
  const chunks = chunkText(body);

  process.stdout.write(`\n• ${source} — "${title}" → ${chunks.length} chunks\n`);

  // Remove any previous rows for this source (idempotent re-ingest).
  const { error: delErr } = await supabase.from('documents').delete().eq('source', source);
  if (delErr) throw new Error(`Delete failed for ${source}: ${delErr.message}`);

  // Embed sequentially — keeps us well under the free-tier rate limit.
  const rows = [];
  for (const chunk of chunks) {
    const embedding = await embedDocument(chunk.content);
    rows.push({
      source,
      title,
      url,
      chunk_index: chunk.index,
      content: chunk.content,
      token_count: chunk.tokenCount,
      embedding,
    });
    process.stdout.write('.');
  }

  const { error: insErr } = await supabase.from('documents').insert(rows);
  if (insErr) throw new Error(`Insert failed for ${source}: ${insErr.message}`);
  process.stdout.write(' done\n');
}

async function main() {
  const files = readdirSync(DOCS_DIR).filter((f) => f.endsWith('.md'));
  if (files.length === 0) {
    console.error(`No .md files found in ${DOCS_DIR}`);
    process.exit(1);
  }

  console.log(`Ingesting ${files.length} document(s) from docs/ ...`);
  const supabase = getSupabaseAdmin();

  for (const file of files) {
    await ingestFile(supabase, file);
  }

  const { count } = await supabase
    .from('documents')
    .select('*', { count: 'exact', head: true });
  console.log(`\n✅ Ingest complete. ${count ?? '?'} chunks in the store.`);
}

main().catch((err) => {
  console.error('\n❌ Ingest failed:', err.message);
  process.exit(1);
});
