/**
 * Retrieval evaluation harness.
 *
 * For each labelled question, we check whether the expected source document
 * appears among the top-k retrieved chunks, and at which rank. Reports:
 *   - Recall@k   : fraction of questions whose expected source was retrieved
 *   - MRR        : mean reciprocal rank of the first correct source
 *   - avg top sim: average similarity of the #1 chunk (a proxy for confidence)
 *
 * Run with (requires an ingested store):
 *   npm run eval                     # uses RETRIEVAL_MODE (default: hybrid)
 *   npm run eval -- --mode=vector    # vector search only
 *   npm run eval -- --mode=compare   # vector vs hybrid, side by side
 */

import nextEnv from '@next/env';
const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { retrieve } from '../lib/retrieval';
import { computeMetrics, type EvalOutcome, type RetrievalMetrics } from '../lib/metrics';
import { env, type RetrievalMode } from '../lib/env';

const __dirname = dirname(fileURLToPath(import.meta.url));

interface EvalCase {
  question: string;
  expectedSource: string;
}

type CliMode = RetrievalMode | 'compare';

function parseMode(argv: string[]): CliMode {
  const arg = argv.find((a) => a.startsWith('--mode='))?.split('=')[1];
  const mode = (arg ?? env.retrieval.mode()) as CliMode;
  if (!['hybrid', 'vector', 'compare'].includes(mode)) {
    throw new Error(`--mode must be hybrid, vector or compare (got "${mode}").`);
  }
  return mode;
}

async function runEval(
  cases: EvalCase[],
  mode: RetrievalMode,
  k: number,
  verbose: boolean,
): Promise<{ metrics: RetrievalMetrics; ranks: number[] }> {
  const outcomes: EvalOutcome[] = [];
  for (const { question, expectedSource } of cases) {
    const chunks = await retrieve(question, { topK: k, mode });
    const rank = chunks.findIndex((c) => c.source === expectedSource); // 0-based
    outcomes.push({ rank, topSimilarity: chunks[0]?.similarity ?? 0 });

    if (verbose) {
      const mark = rank !== -1 ? '✅' : '❌';
      const rankLabel = rank !== -1 ? `rank ${rank + 1}` : 'not found';
      console.log(`${mark}  [${rankLabel.padEnd(9)}] ${question}`);
    }
  }
  return { metrics: computeMetrics(outcomes), ranks: outcomes.map((o) => o.rank) };
}

function printMetrics(m: RetrievalMetrics, k: number) {
  console.log(
    `Recall@${k}`.padEnd(15) + `: ${(m.recall * 100).toFixed(1)}%  (${m.hits}/${m.total})`,
  );
  console.log(`MRR            : ${m.mrr.toFixed(3)}`);
  console.log(`Avg top-1 sim  : ${m.avgTopSimilarity.toFixed(3)}`);
}

async function main() {
  const cases: EvalCase[] = JSON.parse(
    readFileSync(join(__dirname, '..', 'eval', 'questions.json'), 'utf-8'),
  );
  const k = env.retrieval.topK();
  const mode = parseMode(process.argv.slice(2));
  const line = '─'.repeat(60);

  if (mode !== 'compare') {
    console.log(`\nRetrieval eval · ${mode} · ${cases.length} questions · k=${k}\n${line}`);
    const { metrics } = await runEval(cases, mode, k, true);
    console.log(line);
    printMetrics(metrics, k);
    console.log();
    return;
  }

  console.log(`\nRetrieval eval · vector vs hybrid · ${cases.length} questions · k=${k}\n${line}`);
  const vector = await runEval(cases, 'vector', k, false);
  const hybrid = await runEval(cases, 'hybrid', k, false);

  const fmt = (rank: number) => (rank === -1 ? '—' : String(rank + 1));
  console.log(`${'vector'.padStart(6)}  ${'hybrid'.padStart(6)}  question`);
  cases.forEach((c, i) => {
    const v = vector.ranks[i];
    const h = hybrid.ranks[i];
    const better = h !== -1 && (v === -1 || h < v) ? ' ▲' : h !== v ? ' ▼' : '';
    console.log(`${fmt(v).padStart(6)}  ${fmt(h).padStart(6)}  ${c.question}${better}`);
  });

  const row = (label: string, a: number, b: number, digits: number, pct = false) => {
    const show = (x: number) => (pct ? `${(x * 100).toFixed(1)}%` : x.toFixed(digits));
    console.log(`${label.padEnd(14)} ${show(a).padStart(8)}  ${show(b).padStart(8)}`);
  };
  console.log(line);
  console.log(`${''.padEnd(14)} ${'vector'.padStart(8)}  ${'hybrid'.padStart(8)}`);
  row(`Recall@${k}`, vector.metrics.recall, hybrid.metrics.recall, 1, true);
  row('MRR', vector.metrics.mrr, hybrid.metrics.mrr, 3);
  console.log();
}

main().catch((err) => {
  console.error('Eval failed:', err.message);
  process.exit(1);
});
