import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { ProjectTask, ProjectTaskQueue } from "../../shared/tasks";
import type { Spec, SpecBinding } from "../../shared/spec";
import { runBrowserCheck } from "./browserCheck";
import { runOracle } from "./oracles";
import { PROBE_ADAPTER_EXPRESSION } from "./oracles/probes";

const exec = promisify(execFile);
const API = process.env.CIE_API ?? "http://127.0.0.1:4317";
const RUNS = Number(process.env.SHADOW_RUNS ?? 10);
const STAMP = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
const BASE = path.join(
  os.homedir(),
  "Desktop",
  "BAD",
  `stage-patch-${STAMP}${process.env.SHADOW_BASE_SUFFIX ?? ""}`,
);
const TEMPLATE = process.env.SHADOW_TEMPLATE_DIR
  ? path.resolve(process.env.SHADOW_TEMPLATE_DIR)
  : path.join(os.homedir(), "Desktop", "BAD", "canonical-stage3b");

async function runCheckWithRetry(
  ...args: Parameters<typeof runBrowserCheck>
): ReturnType<typeof runBrowserCheck> {
  try {
    return await runBrowserCheck(...args);
  } catch (error) {
    return await runBrowserCheck(...args);
  }
}

const PROBE = PROBE_ADAPTER_EXPRESSION;
const BINDING: SpecBinding = {
  specRev: 1,
  refs: {
    Cell: { locator: ".cell", cardinality: 81 },
    Reset: { locator: "#reset", cardinality: 1 },
    Timer: { locator: "#timer", cardinality: 1 },
    MineCount: { locator: "#mine-count", cardinality: 1 },
  },
  probe: PROBE,
};

interface StageConfig {
  name: string;
  label: string;
  patch: NonNullable<ProjectTask["stagePatch"]>;
  goal: string;
  acceptance: string;
  spec: Spec;
  checker: (
    root: string,
    url: string,
  ) => Promise<{ ok: boolean; summary: string; tokens: 0 }>;
}

function baseSpec(behaviors: Spec["behaviors"], prefix: string): Spec {
  return {
    id: `stage-${prefix}`,
    rev: 1,
    behaviors,
    preserve: [],
    oracles: [],
  };
}

const COUNT_BEHAVIOR: Spec["behaviors"][number] = {
  id: "p1",
  text: "The board still has 81 cells",
  tier: "core",
  kind: "target",
  covers: ["task-1"],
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
};

const FLOOD_BEHAVIOR: Spec["behaviors"][number] = {
  id: "p2",
  text: "Safe flood fill still works",
  tier: "core",
  kind: "interaction",
  covers: ["task-1"],
  given: [],
  when: [{ do: "click", ref: "Cell" }],
  then: [],
  to: [],
  oracle: { name: "minesweeper.floodFill" },
  provenance: "derived",
};

const STAGES: Record<string, StageConfig> = {
  flags: {
    name: "flags",
    label: "3a flags",
    patch: "minesweeper-flags",
    goal:
      "Minesweeper 3a: add only right-click flags and the mine counter. Right-click toggles a flag, opened cells cannot be flagged, and #mine-count shows 10 minus flags. Keep all existing behavior.",
    acceptance:
      "Sağ tık bayrağı açıp kaldırır, açılan hücreye bayrak konmaz, #mine-count 10 - bayrak gösterir ve mevcut board/mine/flood fill değişmez.",
    spec: baseSpec(
      [
        COUNT_BEHAVIOR,
        FLOOD_BEHAVIOR,
        {
          id: "flags",
          text: "Right-click flags a mine and updates the counter",
          tier: "core",
          kind: "interaction",
          covers: ["task-1"],
          given: [],
          when: [
            { do: "click", ref: "Cell" },
            { do: "flagMine", ref: "Cell" },
          ],
          then: [],
          to: [
            {
              op: "eq",
              left: { read: "text", ref: "MineCount" },
              right: { literal: "9", source: "user" },
            },
          ],
          oracle: { name: "minesweeper.flags" },
          provenance: "derived",
        },
      ],
      "flags",
    ),
    checker: async (root, url) => {
      const flagMine =
        `(() => { const p = (${PROBE_ADAPTER_EXPRESSION})(); const pair = (c) => Array.isArray(c) ? c : typeof c === 'string' ? c.split(/[,;:]/).map(Number) : c && typeof c === 'object' ? [c.row ?? c.r ?? c.y, c.col ?? c.c ?? c.x] : null; const mine = (p.mineCells || []).map(pair).filter(Boolean)[0]; const cell = document.querySelector('.cell[data-row=\"' + mine[0] + '\"][data-col=\"' + mine[1] + '\"]'); cell.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 })); return 'flag'; })()`;
      const result = await runCheckWithRetry("stage-flags", root, {
        url,
        steps: [
          { action: "eval", value: "document.querySelectorAll('.cell').length", expectText: "81" },
          { action: "eval", value: "(() => { document.querySelector('.cell').click(); return 'click'; })()", expectText: "click" },
          { action: "eval", value: flagMine, expectText: "flag" },
          { action: "eval", value: `JSON.stringify((${PROBE_ADAPTER_EXPRESSION})())` },
          { action: "eval", value: "document.querySelector('#mine-count').textContent.trim()", expectText: "9" },
          { action: "eval", value: flagMine, expectText: "flag" },
          { action: "eval", value: `JSON.stringify((${PROBE_ADAPTER_EXPRESSION})())` },
          { action: "eval", value: "document.querySelector('#mine-count').textContent.trim()", expectText: "10" },
        ],
      });
      const first = result.steps[3]?.data;
      const second = result.steps[6]?.data;
      const firstProbe = typeof first === "string" ? JSON.parse(first) : first;
      const secondProbe = typeof second === "string" ? JSON.parse(second) : second;
      const firstOracle = runOracle("minesweeper.flags", firstProbe);
      const secondOracle = runOracle("minesweeper.flags", secondProbe);
      return {
        ok: result.ok && result.consoleErrors.length === 0 && firstOracle.ok && secondOracle.ok,
        summary: `${result.summary}\n${JSON.stringify(firstOracle.result)} / ${JSON.stringify(secondOracle.result)}`,
        tokens: 0,
      };
    },
  },
  timer: {
    name: "timer",
    label: "3b timer",
    patch: "minesweeper-timer",
    goal:
      "Minesweeper 3b: add only the timer. The timer starts on the first cell click, #timer shows whole seconds and the probe exposes started/elapsedSeconds. Keep all existing behavior.",
    acceptance:
      "Timer ilk tıklamada başlar, #timer saniye gösterir, probe started/elapsedSeconds döndürür ve mevcut board/mine/flags değişmez.",
    spec: baseSpec(
      [
        COUNT_BEHAVIOR,
        FLOOD_BEHAVIOR,
        {
          id: "timer",
          text: "The timer starts on the first click and advances",
          tier: "core",
          kind: "interaction",
          covers: ["task-1"],
          given: [],
          when: [
            { do: "click", ref: "Cell" },
            { do: "wait", ref: "Cell", value: "1200" },
          ],
          then: [],
          to: [],
          oracle: { name: "minesweeper.timer" },
          provenance: "derived",
        },
      ],
      "timer",
    ),
    checker: async (root, url) => {
      const result = await runCheckWithRetry("stage-timer", root, {
        url,
        steps: [
          { action: "eval", value: "document.querySelectorAll('.cell').length", expectText: "81" },
          { action: "eval", value: "(() => { document.querySelector('.cell').click(); return 'click'; })()", expectText: "click" },
          { action: "eval", value: "new Promise((resolve) => setTimeout(() => resolve('waited'), 1200))", expectText: "waited" },
          { action: "eval", value: `JSON.stringify((${PROBE_ADAPTER_EXPRESSION})())` },
        ],
      });
      const data = result.steps[3]?.data;
      const probe = typeof data === "string" ? JSON.parse(data) : data;
      const oracle = runOracle("minesweeper.timer", probe);
      return {
        ok: result.ok && result.consoleErrors.length === 0 && oracle.ok,
        summary: `${result.summary}\n${JSON.stringify(oracle.result)}`,
        tokens: 0,
      };
    },
  },
  loss: {
    name: "loss",
    label: "3c1 loss",
    patch: "minesweeper-loss",
    goal:
      "Minesweeper 3c1: add only the loss state. Clicking a mine sets status=lost, reveals mines and adds the mine to openedCells. Keep 10 mines and all existing behavior.",
    acceptance:
      "Mayına tıklayınca status lost olur, 10 mayın korunur, mayınlar görünür ve mevcut board/timer/flags değişmez.",
    spec: baseSpec(
      [
        COUNT_BEHAVIOR,
        FLOOD_BEHAVIOR,
        {
          id: "loss",
          text: "Opening a mine loses the game",
          tier: "core",
          kind: "interaction",
          covers: ["task-1"],
          given: [],
          when: [
            { do: "click", ref: "Cell" },
            { do: "loseGame", ref: "Cell" },
          ],
          then: [],
          to: [],
          oracle: { name: "minesweeper.outcome", expect: "lost" },
          provenance: "derived",
        },
      ],
      "loss",
    ),
    checker: async (root, url) => {
      const result = await runCheckWithRetry("stage-loss", root, {
        url,
        steps: [
          { action: "eval", value: "document.querySelectorAll('.cell').length", expectText: "81" },
          { action: "eval", value: "(() => { document.querySelector('.cell').click(); return 'click'; })()", expectText: "click" },
          {
            action: "eval",
            value:
              `(() => { const p=(${PROBE_ADAPTER_EXPRESSION})(); const m=p.mineCells[0]; document.querySelector('.cell[data-row=\\\"'+m[0]+'\\\"][data-col=\\\"'+m[1]+'\\\"]').click(); return 'lose'; })()`,
            expectText: "lose",
          },
          {
            action: "eval",
            value: `JSON.stringify((${PROBE_ADAPTER_EXPRESSION})())`,
          },
        ],
      });
      const data = result.steps[3]?.data;
      const probe = typeof data === "string" ? JSON.parse(data) : data;
      const oracle = runOracle("minesweeper.outcome", probe);
      return {
        ok: result.ok && result.consoleErrors.length === 0 && oracle.ok && probe?.status === "lost",
        summary: `${result.summary}\n${JSON.stringify(oracle.result)}`,
        tokens: 0,
      };
    },
  },
  reset: {
    name: "reset",
    label: "3c2 reset",
    patch: "minesweeper-reset",
    goal:
      "Minesweeper 3c2: add only reset. #reset restores status=playing, openedCells=[], flaggedCells=[], elapsedSeconds=0 and timer 0. Keep all existing behavior.",
    acceptance:
      "Reset oyunu başlangıç durumuna döndürür: status playing, opened/flags boş, timer 0; mevcut board/mine/timer/flags değişmez.",
    spec: baseSpec(
      [
        COUNT_BEHAVIOR,
        FLOOD_BEHAVIOR,
        {
          id: "reset",
          text: "Reset restores a fresh playing board",
          tier: "core",
          kind: "interaction",
          covers: ["task-1"],
          given: [],
          when: [
            { do: "click", ref: "Cell" },
            { do: "reset", ref: "Reset" },
          ],
          then: [],
          to: [],
          oracle: { name: "minesweeper.resetState" },
          provenance: "derived",
        },
      ],
      "reset",
    ),
    checker: async (root, url) => {
      const result = await runCheckWithRetry("stage-reset", root, {
        url,
        steps: [
          { action: "eval", value: "document.querySelectorAll('.cell').length", expectText: "81" },
          { action: "eval", value: "(() => { document.querySelector('.cell').click(); return 'click'; })()", expectText: "click" },
          { action: "eval", value: "(() => { document.querySelector('#reset').click(); return 'reset'; })()", expectText: "reset" },
          {
            action: "eval",
            value: `(() => sessionStorage.getItem("__cieReset") === "1" ? "RESET" : "NO_RESET")()`,
            expectText: "RESET",
          },
          { action: "reload" },
          {
            action: "eval",
            value: `JSON.stringify((${PROBE_ADAPTER_EXPRESSION})())`,
          },
        ],
      });
      const data = result.steps[5]?.data;
      const probe = typeof data === "string" ? JSON.parse(data) : data;
      const oracle = runOracle("minesweeper.resetState", probe);
      return {
        ok: result.ok && result.consoleErrors.length === 0 && oracle.ok,
        summary: `${result.summary}\n${JSON.stringify(oracle.result)}`,
        tokens: 0,
      };
    },
  },
  win: {
    name: "win",
    label: "3c3 win",
    patch: "minesweeper-win",
    goal:
      "Minesweeper 3c3: add only win detection. When every safe cell is opened, status=won, timer stops and no mine is opened. Keep all existing behavior.",
    acceptance:
      "Tüm güvenli hücreler açılınca status won olur, mayın açılmaz ve mevcut board/timer/flags değişmez.",
    spec: baseSpec(
      [
        COUNT_BEHAVIOR,
        FLOOD_BEHAVIOR,
        {
          id: "win",
          text: "Opening every safe cell wins the game",
          tier: "core",
          kind: "interaction",
          covers: ["task-1"],
          given: [],
          when: [
            { do: "click", ref: "Cell" },
            { do: "winGame", ref: "Cell" },
          ],
          then: [],
          to: [],
          oracle: { name: "minesweeper.outcome", expect: "won" },
          provenance: "derived",
        },
      ],
      "win",
    ),
    checker: async (root, url) => {
      const result = await runCheckWithRetry("stage-win", root, {
        url,
        steps: [
          { action: "eval", value: "document.querySelectorAll('.cell').length", expectText: "81" },
          { action: "eval", value: "(() => { document.querySelector('.cell').click(); return 'click'; })()", expectText: "click" },
          {
            action: "eval",
            value:
              `(() => { const p=(${PROBE_ADAPTER_EXPRESSION})(); const mines=new Set((p.mineCells||[]).map(c=>c[0]+','+c[1])); for (const cell of document.querySelectorAll('.cell')) { if(!mines.has(cell.dataset.row+','+cell.dataset.col)) cell.click(); } return 'win'; })()`,
            expectText: "win",
          },
          {
            action: "eval",
            value: `JSON.stringify((${PROBE_ADAPTER_EXPRESSION})())`,
          },
        ],
      });
      const data = result.steps[3]?.data;
      const probe = typeof data === "string" ? JSON.parse(data) : data;
      const oracle = runOracle("minesweeper.outcome", probe);
      return {
        ok: result.ok && result.consoleErrors.length === 0 && oracle.ok && probe?.status === "won",
        summary: `${result.summary}\n${JSON.stringify(oracle.result)}`,
        tokens: 0,
      };
    },
  },
};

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
        ext === ".html" ? "text/html; charset=utf-8" : ext === ".js" ? "text/javascript; charset=utf-8" : "text/css; charset=utf-8",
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

async function postJson(url: string, body: unknown): Promise<any> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(900_000),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${response.status}: ${text.slice(0, 400)}`);
  return JSON.parse(text);
}

async function postStream(url: string, body: unknown): Promise<string> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(900_000),
  });
  if (!response.ok) throw new Error(`${response.status}: ${(await response.text()).slice(0, 400)}`);
  return response.text();
}

function parseEvents(text: string): any[] {
  return text
    .split("\n")
    .filter(Boolean)
    .flatMap((line) => {
      try {
        return [JSON.parse(line)];
      } catch {
        return [];
      }
    });
}

async function runStage(stage: StageConfig, run: number): Promise<Record<string, unknown>> {
  const root = path.join(BASE, `${stage.name}-${run}`);
  await rm(root, { recursive: true, force: true });
  await cp(TEMPLATE, root, { recursive: true });
  await mkdir(path.join(root, ".cie", "agent"), { recursive: true });
  await writeFile(
    path.join(root, ".cie", "agent", "spec.json"),
    JSON.stringify({ spec: stage.spec, binding: BINDING }, null, 2),
  );
  const at = new Date().toISOString();
  const task: ProjectTask = {
    id: "task-1",
    title: stage.label,
    detail: `${stage.goal}\n\nThis is a deterministic stage patch. Do not involve an agent.`,
    acceptance: stage.acceptance,
    status: "pending",
    effort: "standard",
    role: "main",
    action: "update",
    surface: "ui",
    readOnly: false,
    verificationOnly: false,
    microEdit: false,
    buildSession: true,
    stagePatch: stage.patch as ProjectTask["stagePatch"],
    checklist: [
      {
        id: "task-1",
        title: stage.label,
        acceptance: stage.acceptance,
      },
    ],
    stepBudget: 24,
    dependsOn: [],
    attempts: 0,
    changedFiles: [],
    commands: [],
    tokenBudget: 160_000,
    costBudgetUsd: 0.12,
    createdAt: at,
    updatedAt: at,
  };
  const queue: ProjectTaskQueue = {
    version: 1,
    projectId: "",
    goal: stage.goal,
    status: "idle",
    createdAt: at,
    updatedAt: at,
    notesPath: ".cie/agent/context.md",
    planPath: ".cie/agent/TASKS.md",
    contextPath: ".cie/agent/context.md",
    digestPath: ".cie/agent/context-digest.md",
    spec: stage.spec,
    specBinding: BINDING,
    tasks: [task],
  };
  await exec("git", ["init", "-q"], { cwd: root });
  await exec("git", ["add", "-A"], { cwd: root });
  await exec(
    "git",
    ["-c", "user.name=B.A.D Shadow", "-c", "user.email=shadow@local", "commit", "-qm", "chore: stage patch"],
    { cwd: root },
  );
  const analysis = await postJson(`${API}/api/analyze`, { path: root });
  if (!analysis?.id) throw new Error("analyze returned no project id");
  await writeFile(
    path.join(root, ".cie", "agent", "tasks.json"),
    JSON.stringify({ ...queue, projectId: analysis.id }, null, 2),
  );
  const text = await postStream(`${API}/api/projects/${analysis.id}/ai/loop/stream`, {
    instruction: stage.goal,
    workspaceMode: "build",
    language: "tr",
    maxTasks: 1,
    maxMinutes: 4,
    allowWrite: true,
    allowCommands: false,
    specVerify: true,
    confirmed: true,
    clarified: true,
  });
  const events = parseEvents(text);
  const done = events.find((event) => event.type === "done")?.result;
  const error = events.find((event) => event.type === "error")?.message;
  let current: any;
  try {
    current = JSON.parse(await readFile(path.join(root, ".cie", "agent", "tasks.json"), "utf8"));
  } catch {
    current = null;
  }
  const taskState = current?.tasks?.[0];
  const server = await serve(root);
  let checked;
  try {
    checked = await stage.checker(root, server.url);
  } finally {
    await server.close();
  }
  return {
    stage: stage.name,
    run,
    project: root,
    status: taskState?.status ?? (done ? "unknown" : "error"),
    verification: taskState?.verification?.command,
    tokens: done?.tokenUsage?.totalTokens ?? 0,
    correct: checked.ok,
    error: error ?? null,
    summary: checked.summary.slice(0, 600),
  };
}

async function main(): Promise<void> {
  const only = process.argv.includes("--stage")
    ? process.argv[process.argv.indexOf("--stage") + 1]
    : undefined;
  const stages = only ? [STAGES[only]].filter(Boolean) : Object.values(STAGES);
  if (stages.length === 0) throw new Error(`unknown stage: ${only}`);
  await mkdir(BASE, { recursive: true });
  const rows: Record<string, unknown>[] = [];
  for (const stage of stages) {
    for (let run = 1; run <= RUNS; run += 1) {
      try {
        const row = await runStage(stage, run);
        rows.push(row);
        console.error(
          `${stage.name} ${run}/${RUNS}: ${row.status} · ${row.tokens} tokens · correct ${row.correct}`,
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        rows.push({ stage: stage.name, run, status: "error", correct: false, error: message });
        console.error(`${stage.name} ${run}/${RUNS}: ERROR ${message}`);
      }
    }
  }
  const byStage = Object.fromEntries(
    stages.map((stage) => {
      const stageRows = rows.filter((row) => row.stage === stage.name);
      return [
        stage.name,
        {
          runs: stageRows.length,
          correct: stageRows.filter((row) => row.correct === true).length,
          completed: stageRows.filter((row) => row.status === "done").length,
          falsePass: stageRows.filter(
            (row) => row.status === "done" && row.correct !== true,
          ).length,
          tokens: stageRows.reduce((sum, row) => sum + Number(row.tokens ?? 0), 0),
        },
      ];
    }),
  );
  console.log(JSON.stringify({ base: BASE, runs: RUNS, byStage, rows }, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack ?? error.message : error);
  process.exitCode = 1;
});
