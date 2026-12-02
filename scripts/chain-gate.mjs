#!/usr/bin/env node
// Summarize cumulative-chain runs and apply the release gate.
// Usage: node scripts/chain-gate.mjs 17 18 19
//        node scripts/chain-gate.mjs 20-29
import fs from "node:fs";

const STAGES = [
  "1",
  "2a",
  "2b",
  "2c",
  "patch-flags",
  "patch-timer",
  "patch-loss",
  "patch-reset",
  "patch-win",
];

const DEFAULT_MAX_AVG_TOKENS = 400_000;
const DEFAULT_MAX_RUN_TOKENS = 600_000;

function parseArgs(argv) {
  const runs = [];
  for (const arg of argv) {
    const range = arg.match(/^(\d+)-(\d+)$/);
    if (range) {
      for (let i = Number(range[1]); i <= Number(range[2]); i += 1) runs.push(i);
    } else if (/^\d+$/.test(arg)) {
      runs.push(Number(arg));
    }
  }
  return runs;
}

function readRun(index) {
  const rows = [];
  for (const stage of STAGES) {
    const file = `/tmp/chain-run${index}/${stage}.json`;
    if (!fs.existsSync(file)) {
      rows.push({ stage, missing: true, status: "missing", tokens: 0, correct: false });
      continue;
    }
    const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    const row = Array.isArray(parsed.results) ? parsed.results[0] : parsed.rows?.[0];
    rows.push({
      stage,
      status: row?.status ?? "unknown",
      tokens: Number(row?.tokens ?? 0),
      correct: row?.correct === true,
    });
  }
  const totalTokens = rows.reduce((sum, row) => sum + row.tokens, 0);
  return {
    run: index,
    rows,
    totalTokens,
    allDone: rows.every((row) => row.status === "done"),
    allCorrect: rows.every((row) => row.correct),
    falsePass: rows.filter((row) => row.status === "done" && !row.correct).length,
    falseFail: rows.filter((row) => row.status !== "done" && row.correct).length,
  };
}

function percentile(values, p) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, index)];
}

const runs = parseArgs(process.argv.slice(2));
if (runs.length === 0) {
  console.error("Pass at least one run index, for example: node scripts/chain-gate.mjs 20-29");
  process.exit(2);
}

const results = runs.map(readRun);
const totals = results.map((result) => result.totalTokens);
const avg = Math.round(totals.reduce((sum, value) => sum + value, 0) / totals.length);
const max = Math.max(...totals);
const min = Math.min(...totals);

const perStage = Object.fromEntries(
  STAGES.map((stage) => {
    const rows = results.map((result) => result.rows.find((row) => row.stage === stage));
    return [
      stage,
      {
        done: rows.filter((row) => row.status === "done").length,
        correct: rows.filter((row) => row.correct).length,
        tokens: rows.reduce((sum, row) => sum + row.tokens, 0),
      },
    ];
  }),
);

const gate = {
  runs: results.length,
  fullyCorrect: results.filter((result) => result.allCorrect && result.allDone).length,
  falsePass: results.reduce((sum, result) => sum + result.falsePass, 0),
  falseFail: results.reduce((sum, result) => sum + result.falseFail, 0),
  avgTokens: avg,
  minTokens: min,
  maxTokens: max,
  p90Tokens: percentile(totals, 90),
  maxAvgTokens: DEFAULT_MAX_AVG_TOKENS,
  maxRunTokens: DEFAULT_MAX_RUN_TOKENS,
};

gate.checks = {
  allCorrect: gate.fullyCorrect === gate.runs,
  noFalsePass: gate.falsePass === 0,
  avgWithinBudget: gate.avgTokens <= gate.maxAvgTokens,
  runWithinBudget: gate.maxTokens <= gate.maxRunTokens,
};
gate.releaseReady = Object.values(gate.checks).every(Boolean);

console.log(JSON.stringify({ gate, perStage, runs: results }, null, 2));
process.exit(gate.releaseReady ? 0 : 1);
