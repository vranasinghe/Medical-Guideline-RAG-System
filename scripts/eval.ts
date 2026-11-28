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
import { computeMetrics, type EvalOutcome } from '../lib/metrics';
import { env } from '../lib/env';

const __dirname = dirname(fileURLToPath(import.meta.url));

interface EvalCase {
  question: string;
  expectedSource: string;
}

async function main() {
  const cases: EvalCase[] = JSON.parse(
    readFileSync(join(__dirname, '..', 'eval', 'questions.json'), 'utf-8'),
  );

  const k = env.retrieval.topK();
  const outcomes: EvalOutcome[] = [];

  console.log(`\nRetrieval eval over ${cases.length} questions (k=${k})\n${'─'.repeat(60)}`);

  for (const { question, expectedSource } of cases) {
    const chunks = await retrieve(question, { topK: k });
    const rank = chunks.findIndex((c) => c.source === expectedSource); // 0-based
    outcomes.push({ rank, topSimilarity: chunks[0]?.similarity ?? 0 });

    const mark = rank !== -1 ? '✅' : '❌';
    const rankLabel = rank !== -1 ? `rank ${rank + 1}` : 'not found';
    console.log(`${mark}  [${rankLabel.padEnd(9)}] ${question}`);
  }

  const m = computeMetrics(outcomes);
  console.log('─'.repeat(60));
  console.log(
    `Recall@${k}`.padEnd(15) + `: ${(m.recall * 100).toFixed(1)}%  (${m.hits}/${m.total})`,
  );
  console.log(`MRR            : ${m.mrr.toFixed(3)}`);
  console.log(`Avg top-1 sim  : ${m.avgTopSimilarity.toFixed(3)}\n`);
}

main().catch((err) => {
  console.error('Eval failed:', err.message);
  process.exit(1);
});
