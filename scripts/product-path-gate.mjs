#!/usr/bin/env node
// Summarize product-path smoke runs and apply the acceptance gate.
// Usage: node scripts/product-path-gate.mjs /tmp/product-path-run1.json /tmp/product-path-run2.json ...
import fs from "node:fs";

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error("Pass at least one product-path result JSON file.");
  process.exit(2);
}

const MAX_AVG_TOKENS = 280_000;
const MAX_RUN_TOKENS = 320_000;

const rows = files.map((file) => {
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  return {
    file,
    base: data.base,
    status: data.status,
    tokens: Number(data.tokens ?? 0),
    spec: data.spec === true,
    behaviors: Number(data.behaviors ?? 0),
    verification: data.verification ?? null,
    browserOk: data.browserOk === true,
    browserSummary: String(data.browserSummary ?? "").split("\n")[0],
    error: data.error ?? null,
  };
});

const totals = rows.map((row) => row.tokens);
const avg = Math.round(totals.reduce((sum, value) => sum + value, 0) / totals.length);
const gate = {
  runs: rows.length,
  done: rows.filter((row) => row.status === "done").length,
  browserOk: rows.filter((row) => row.browserOk).length,
  specCreated: rows.filter((row) => row.spec).length,
  verifySpec: rows.filter(
    (row) => row.verification?.command === "verify_spec" && row.verification?.ok === true,
  ).length,
  avgTokens: avg,
  minTokens: Math.min(...totals),
  maxTokens: Math.max(...totals),
  maxAvgTokens: MAX_AVG_TOKENS,
  maxRunTokens: MAX_RUN_TOKENS,
};
gate.checks = {
  allDone: gate.done === gate.runs,
  allBrowserOk: gate.browserOk === gate.runs,
  allSpecCreated: gate.specCreated === gate.runs,
  allVerifySpec: gate.verifySpec === gate.runs,
  avgWithinBudget: gate.avgTokens <= gate.maxAvgTokens,
  runWithinBudget: gate.maxTokens <= gate.maxRunTokens,
};
gate.passed = Object.values(gate.checks).every(Boolean);

console.log(JSON.stringify({ gate, rows }, null, 2));
process.exit(gate.passed ? 0 : 1);
