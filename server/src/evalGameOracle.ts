import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import type { AddressInfo } from "node:net";
import { verifySpec } from "./ai/specVerify";
import { GAME_ORACLE_SCENARIOS } from "./gameOracleFixtures";

const RUNS = Number(process.env.ORACLE_RUNS ?? 10);
const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
};

async function serve(root: string): Promise<{ url: string; close: () => Promise<void> }> {
  const server = createServer(async (request, response) => {
    const requested = decodeURIComponent((request.url ?? "/").split("?")[0] ?? "/");
    const relative = requested === "/" ? "index.html" : requested.replace(/^\/+/, "");
    const absolute = path.resolve(root, relative);
    try {
      const body = await readFile(absolute);
      response.setHeader("Content-Type", MIME[path.extname(absolute)] ?? "application/octet-stream");
      response.end(body);
    } catch {
      response.statusCode = 404;
      response.end("not found");
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${address.port}/`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

interface Row {
  scenario: string;
  expected: "pass" | "fail";
  runs: number;
  passes: number;
  fails: number;
  falseFail: number;
  falsePass: number;
  harnessBlame: number;
  appBlame: number;
  oracleBlame: number;
  layers: Record<string, number>;
  avgMs: number;
  tokens: number;
  evidenceSample?: string;
}

async function main(): Promise<void> {
  const rows: Row[] = [];
  for (const [name, scenario] of Object.entries(GAME_ORACLE_SCENARIOS)) {
    const exists = await stat(scenario.root).catch(() => null);
    if (!exists) {
      console.error(`skip ${name}: ${scenario.root} not found`);
      continue;
    }
    const server = await serve(scenario.root);
    const row: Row = {
      scenario: name,
      expected: scenario.expected,
      runs: 0,
      passes: 0,
      fails: 0,
      falseFail: 0,
      falsePass: 0,
      harnessBlame: 0,
      appBlame: 0,
      oracleBlame: 0,
      layers: {},
      avgMs: 0,
      tokens: 0,
    };
    let totalMs = 0;
    try {
      for (let index = 0; index < RUNS; index += 1) {
        const started = Date.now();
        const verdict = await verifySpec({
          spec: scenario.spec,
          binding: scenario.binding,
          behaviorId: scenario.spec.behaviors[0]?.id ?? "b1",
          projectId: `game-oracle-${name}`,
          rootPath: scenario.root,
          path: scenario.path,
          url: server.url,
        });
        totalMs += Date.now() - started;
        row.runs += 1;
        row.layers[verdict.layer] = (row.layers[verdict.layer] ?? 0) + 1;
        if (verdict.status === "pass") {
          row.passes += 1;
          if (scenario.expected === "fail") row.falsePass += 1;
        } else {
          row.fails += 1;
          if (verdict.status === "fail" && scenario.expected === "pass") row.falseFail += 1;
          if (verdict.blame === "harness") row.harnessBlame += 1;
          if (verdict.blame === "app") row.appBlame += 1;
          if (verdict.blame === "oracle") row.oracleBlame += 1;
        }
        if (!row.evidenceSample) {
          row.evidenceSample = verdict.evidence.find((line) => line.startsWith("Oracle "));
        }
      }
    } finally {
      await server.close();
    }
    row.avgMs = Math.round(totalMs / Math.max(1, row.runs));
    rows.push(row);
    console.error(
      `${name}: expected ${row.expected} · pass ${row.passes}/${row.runs} · falsePass ${row.falsePass} · falseFail ${row.falseFail} · ${row.avgMs}ms`,
    );
  }
  console.log(
    JSON.stringify(
      {
        runsPerScenario: RUNS,
        tokens: 0,
        rows,
        totals: {
          falsePass: rows.reduce((sum, row) => sum + row.falsePass, 0),
          falseFail: rows.reduce((sum, row) => sum + row.falseFail, 0),
          harnessBlame: rows.reduce((sum, row) => sum + row.harnessBlame, 0),
          runs: rows.reduce((sum, row) => sum + row.runs, 0),
        },
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack ?? error.message : error);
  process.exitCode = 1;
});
