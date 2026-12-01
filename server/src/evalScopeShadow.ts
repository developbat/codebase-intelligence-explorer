import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import type { AddressInfo } from "node:net";
import type { Spec } from "../../shared/spec";
import { readScopeFiles, scopeShadow } from "./ai/scopeShadow";
import { verifySpecAll } from "./ai/specVerify";

const PROJECTS = "/tmp/build-stage3a-10x-b.json";
const BASELINE = path.join(
  process.env.HOME ?? "/Users",
  "Desktop",
  "BAD",
  "stage2b-base-template",
);

async function serve(root: string): Promise<{ url: string; close: () => Promise<void> }> {
  const server = createServer(async (request, response) => {
    let relative = decodeURIComponent((request.url ?? "/").split("?")[0] ?? "/");
    if (relative === "/") relative = "/index.html";
    const absolute = path.resolve(root, relative.replace(/^\/+/, ""));
    try {
      const body = await readFile(absolute);
      const ext = path.extname(absolute);
      response.setHeader(
        "Content-Type",
        ext === ".html"
          ? "text/html; charset=utf-8"
          : ext === ".js"
            ? "text/javascript; charset=utf-8"
            : "text/css; charset=utf-8",
      );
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

const PRESERVE_SPEC: Spec = {
  id: "scope-shadow-preserve",
  rev: 1,
  behaviors: [
    {
      id: "p1",
      text: "The board still has 81 cells",
      tier: "core",
      kind: "target",
      covers: ["preserve"],
      given: [],
      when: [],
      then: [],
      to: [
        {
          op: "eq",
          left: { read: "count", ref: "Cell" },
          right: { literal: 81, source: "user" },
        },
      ],
      provenance: "user",
    },
    {
      id: "p2",
      text: "Opening a cell still flood-fills safely",
      tier: "core",
      kind: "interaction",
      covers: ["preserve"],
      given: [],
      when: [{ do: "click", ref: "Cell" }],
      then: [],
      to: [],
      oracle: { name: "minesweeper.floodFill" },
      provenance: "derived",
    },
  ],
  preserve: [],
  oracles: [],
};

const BINDING = {
  specRev: 1,
  refs: { Cell: { locator: ".cell", cardinality: 81 } },
  probe:
    '() => { const probe = window.__cieProbe; return typeof probe === "function" ? probe() : probe; }',
};

async function preservePass(root: string): Promise<boolean> {
  const server = await serve(root);
  try {
    const result = await verifySpecAll({
      spec: PRESERVE_SPEC,
      binding: BINDING,
      checklistIds: ["preserve"],
      projectId: "scope-shadow",
      rootPath: root,
      path: "index.html",
      url: server.url,
    }).catch(() => null);
    return result?.summary.complete === true;
  } finally {
    await server.close();
  }
}

async function main(): Promise<void> {
  const stage = JSON.parse(await readFile(PROJECTS, "utf8")) as {
    results: Array<{
      run: number;
      name?: string;
      project: string;
      status: string;
      tokens: number;
      correct: boolean;
    }>;
  };
  const baselineFiles = await readScopeFiles(BASELINE, ["index.html", "app.js"]);
  const baselinePreserve = await preservePass(BASELINE);
  const rows: Array<Record<string, unknown>> = [];
  for (const result of stage.results) {
    const files = await readScopeFiles(result.project, ["index.html", "app.js"]);
    const shadow = scopeShadow({
      before: baselineFiles,
      after: files,
      frozenSymbols: ["placeMines", "MINE_COUNT"],
    });
    const passedPreserve = await preservePass(result.project);
    rows.push({
      run: result.run,
      status: result.status,
      tokens: result.tokens,
      correct: result.correct,
      addedLines: shadow.diff.addedLines,
      deletedLines: shadow.diff.deletedLines,
      filesChanged: shadow.diff.filesChanged,
      frozenChanges: shadow.frozenChanges,
      budgetExceeded: shadow.budgetExceeded,
      violations: shadow.violations,
      preservePass: passedPreserve,
      preserveRegression: baselinePreserve && !passedPreserve,
    });
  }
  const violations = rows.filter((row) => (row.violations as string[]).length > 0);
  const added = rows.map((row) => row.addedLines as number).sort((a, b) => a - b);
  const median = added.length > 0 ? added[Math.floor(added.length / 2)] : 0;
  const output = {
    mode: "shadow",
    baselinePreserve,
    baselineFiles: Object.keys(baselineFiles),
    budget: { maxAddedLines: 60, maxDeletedLines: 10, maxFiles: 2 },
    totals: {
      runs: rows.length,
      scopeViolations: violations.length,
      frozenChanges: rows.filter((row) => (row.frozenChanges as string[]).length > 0).length,
      budgetExceeded: rows.filter((row) => row.budgetExceeded === true).length,
      preserveRegressions: rows.filter((row) => row.preserveRegression === true).length,
      completed: rows.filter((row) => row.status === "done").length,
      correct: rows.filter((row) => row.correct === true).length,
      medianAddedLines: median,
      p90AddedLines: added.length > 0 ? added[Math.min(added.length - 1, Math.floor(added.length * 0.9))] : 0,
      tokens: rows.reduce((sum, row) => sum + (row.tokens as number), 0),
    },
    rows,
  };
  console.log(JSON.stringify(output, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack ?? error.message : error);
  process.exitCode = 1;
});
