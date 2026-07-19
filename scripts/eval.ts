/**
 * Retrieval evaluation harness.
 *
 * For each labelled question, we check whether the expected source document
 * appears among the top-k retrieved chunks, and at which rank. Reports:
 *   - Recall@k   : fraction of questions whose expected source was retrieved
 *   - MRR        : mean reciprocal rank of the first correct source
 *   - avg top sim: average similarity of the #1 chunk (a proxy for confidence)
 *
 * Run with:  npm run eval   (requires an ingested store).
 */

import nextEnv from '@next/env';
const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { retrieve } from '../lib/retrieval';

const __dirname = dirname(fileURLToPath(import.meta.url));

interface EvalCase {
  question: string;
  expectedSource: string;
}

async function main() {
  const cases: EvalCase[] = JSON.parse(
    readFileSync(join(__dirname, '..', 'eval', 'questions.json'), 'utf-8'),
  );

  let hits = 0;
  let reciprocalSum = 0;
  let topSimSum = 0;

  console.log(`\nRetrieval eval over ${cases.length} questions\n${'─'.repeat(60)}`);

  for (const { question, expectedSource } of cases) {
    const chunks = await retrieve(question);
    const rank = chunks.findIndex((c) => c.source === expectedSource); // 0-based
    const found = rank !== -1;
    if (found) {
      hits += 1;
      reciprocalSum += 1 / (rank + 1);
    }
    topSimSum += chunks[0]?.similarity ?? 0;

    const mark = found ? '✅' : '❌';
    const rankLabel = found ? `rank ${rank + 1}` : 'not found';
    console.log(`${mark}  [${rankLabel.padEnd(9)}] ${question}`);
  }

  const n = cases.length;
  console.log('─'.repeat(60));
  console.log(`Recall@${5}      : ${((hits / n) * 100).toFixed(1)}%  (${hits}/${n})`);
  console.log(`MRR            : ${(reciprocalSum / n).toFixed(3)}`);
  console.log(`Avg top-1 sim  : ${(topSimSum / n).toFixed(3)}\n`);
}

main().catch((err) => {
  console.error('Eval failed:', err.message);
  process.exit(1);
});
