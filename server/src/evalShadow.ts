import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";
import { verifySpec } from "./ai/specVerify";
import { SPEC_SCENARIOS, type SpecScenarioFixture } from "./specLibrary";

const RUNS = Number(process.env.SHADOW_RUNS ?? 10);

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function homeProject(folder: string): string {
  return path.join(os.homedir(), "Desktop", "BAD", folder);
}

const TARGETS: Record<string, { root: string; scenarios: string[] }> = {
  sudoku: {
    root: arg("sudoku") ?? homeProject("test-sudoku-eval-20261129-2"),
    scenarios: ["sudoku"],
  },
  minesweeper: {
    root: arg("minesweeper") ?? homeProject("test-mine-field-eval-20261129-2"),
    scenarios: ["minesweeper", "minesweeper-bad-binding", "minesweeper-vacuous"],
  },
  chess: {
    root: arg("chess") ?? homeProject("test-cat-chest-eval-20261129-23"),
    scenarios: ["chess"],
  },
};

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};

async function serve(root: string): Promise<{ url: string; close: () => Promise<void> }> {
  const server = createServer(async (request, response) => {
    const requested = decodeURIComponent((request.url ?? "/").split("?")[0] ?? "/");
    const relative = requested === "/" ? "index.html" : requested.replace(/^\/+/, "");
    const absolute = path.resolve(root, relative);
    if (!absolute.startsWith(path.resolve(root))) {
      response.statusCode = 403;
      response.end("forbidden");
      return;
    }
    try {
      const info = await stat(absolute);
      const file = info.isDirectory() ? path.join(absolute, "index.html") : absolute;
      const body = await readFile(file);
      response.setHeader("Content-Type", MIME[path.extname(file)] ?? "application/octet-stream");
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

interface ShadowRow {
  scenario: string;
  expected: "pass" | "fail";
  runs: number;
  passes: number;
  fails: number;
  alreadySatisfied: number;
  falsePass: number;
  falseFail: number;
  harnessBlame: number;
  bindingBlame: number;
  specBlame: number;
  appBlame: number;
  layers: Record<string, number>;
  avgMs: number;
  /** Deterministic checks make no model calls, so shadow tokens stay zero. */
  tokens: number;
}

function expectedFor(name: string): "pass" | "fail" {
  return name.includes("bad") || name.includes("vacuous") ? "fail" : "pass";
}

async function runScenario(
  fixture: SpecScenarioFixture,
  name: string,
  url: string,
  rootPath: string,
  projectId: string,
): Promise<ShadowRow> {
  const row: ShadowRow = {
    scenario: name,
    expected: expectedFor(name),
    runs: 0,
    passes: 0,
    fails: 0,
    alreadySatisfied: 0,
    falsePass: 0,
    falseFail: 0,
    harnessBlame: 0,
    bindingBlame: 0,
    specBlame: 0,
    appBlame: 0,
    layers: {},
    avgMs: 0,
    tokens: 0,
  };
  let totalMs = 0;
  for (let index = 0; index < RUNS; index += 1) {
    const started = Date.now();
    const verdict = await verifySpec({
      spec: fixture.spec,
      binding: fixture.binding,
      behaviorId: fixture.spec.behaviors[0]?.id ?? "b1",
      projectId,
      rootPath,
      path: fixture.path,
      url,
    }).catch((error) => {
      console.error(`${name} run ${index + 1} threw:`, error);
      return null;
    });
    totalMs += Date.now() - started;
    row.runs += 1;
    if (!verdict) {
      row.fails += 1;
      if (row.expected === "pass") row.falseFail += 1;
      continue;
    }
    row.layers[verdict.layer] = (row.layers[verdict.layer] ?? 0) + 1;
    if (verdict.status === "pass") row.passes += 1;
    else if (verdict.status === "already_satisfied") row.alreadySatisfied += 1;
    else {
      row.fails += 1;
      if (verdict.blame === "harness") row.harnessBlame += 1;
      if (verdict.blame === "binding") row.bindingBlame += 1;
      if (verdict.blame === "spec") row.specBlame += 1;
      if (verdict.blame === "app") row.appBlame += 1;
    }
    const passed = verdict.status === "pass" || verdict.status === "already_satisfied";
    if (row.expected === "fail" && passed) row.falsePass += 1;
    if (row.expected === "pass" && verdict.status === "fail") row.falseFail += 1;
  }
  row.avgMs = Math.round(totalMs / Math.max(1, row.runs));
  return row;
}

async function main(): Promise<void> {
  const rows: ShadowRow[] = [];
  for (const [target, config] of Object.entries(TARGETS)) {
    const exists = await stat(config.root).catch(() => null);
    if (!exists) {
      console.error(`skip ${target}: ${config.root} not found`);
      continue;
    }
    const server = await serve(config.root);
    try {
      for (const name of config.scenarios) {
        const fixture = SPEC_SCENARIOS[name];
        if (!fixture) throw new Error(`unknown scenario: ${name}`);
        const row = await runScenario(fixture, name, server.url, config.root, `shadow-${target}`);
        rows.push(row);
        console.error(
          `${name}: ${row.passes}/${row.runs} pass · falsePass ${row.falsePass} · falseFail ${row.falseFail} · ${row.avgMs}ms`,
        );
      }
    } finally {
      await server.close();
    }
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
