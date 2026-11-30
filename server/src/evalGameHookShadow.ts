import { cp, mkdir, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const exec = promisify(execFile);
const API = process.env.CIE_API ?? "http://127.0.0.1:4317";
const RUNS = Number(process.env.SHADOW_RUNS ?? 3);
const GAME = process.env.SHADOW_GAME ?? "minesweeper";
const STAMP = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
const BASE = path.join(os.homedir(), "Desktop", "BAD", `game-hook-${GAME}-${STAMP}`);

interface GameConfig {
  source: string;
  goal: string;
  hookFile: string;
}

const GAMES: Record<string, GameConfig> = {
  minesweeper: {
    source: path.join(os.homedir(), "Desktop", "BAD", "test-mine-field-eval-20261129-2"),
    goal:
      "Minesweeper oyununda app.js içine gizli window.__cieProbe test hook'unu ekle; hook width, height ve mineCells ile openedCells alanlarını [row, col] çiftleri olarak döndüren kodu ekle.",
    hookFile: "app.js",
  },
  sudoku: {
    source: path.join(os.homedir(), "Desktop", "BAD", "test-sudoku-eval-20261129-2"),
    goal:
      "Sudoku oyununda index.html içine gizli window.__cieProbe test hook'unu ekle; hook görünür tahtayı grid, size, boxRows ve boxCols alanlarıyla döndüren kodu ekle. Oyunun mevcut gerçek boyutlarını koru; 9x9 varsayma.",
    hookFile: "index.html",
  },
  chess: {
    source: path.join(os.homedir(), "Desktop", "BAD", "test-cat-chest-eval-20261129-23"),
    goal:
      "Satranç oyununda ui.js içine gizli window.__cieProbe test hook'unu ekle; hook güncel FEN'i, square 'e2' ve move 'e4' alanlarını döndüren kodu ekle.",
    hookFile: "ui.js",
  },
};

const CONFIG = GAMES[GAME];
if (!CONFIG) throw new Error(`unknown SHADOW_GAME: ${GAME}`);

interface RunResult {
  run: number;
  project: string;
  status: string;
  stopped: string;
  tokens: number;
  attempts: number;
  checklist: string[];
  changedFiles: string[];
  steps: string[];
  correct: boolean;
  falsePass: boolean;
  falseFail: boolean;
  error?: string;
}

async function postJson(url: string, body: unknown): Promise<any> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(900_000),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${response.status}: ${text.slice(0, 500)}`);
  return JSON.parse(text);
}

async function postStream(url: string, body: unknown): Promise<string> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(900_000),
  });
  if (!response.ok) throw new Error(`${response.status}: ${(await response.text()).slice(0, 500)}`);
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

async function runOnce(run: number): Promise<RunResult> {
  const root = path.join(BASE, `run-${run}`);
  await rm(root, { recursive: true, force: true });
  await cp(CONFIG.source, root, {
    recursive: true,
    filter: (source) => !/[\\/](?:\.git|\.cie|\.venv)(?:[\\/]|$)/.test(source),
  });
  await mkdir(path.join(root, ".cie"), { recursive: true });
  await exec("git", ["init", "-q"], { cwd: root });
  await exec("git", ["add", "-A"], { cwd: root });
  await exec(
    "git",
    ["-c", "user.name=B.A.D Shadow", "-c", "user.email=shadow@local", "commit", "-qm", "chore: game hook fixture"],
    { cwd: root },
  );
  const analysis = await postJson(`${API}/api/analyze`, { path: root });
  if (!analysis?.id) throw new Error("analyze returned no project id");
  const base = {
    instruction: CONFIG.goal,
    workspaceMode: "build",
    language: "tr",
    maxTasks: 3,
    maxMinutes: 8,
    allowWrite: true,
    allowCommands: true,
    specVerify: true,
  };
  let text = await postStream(`${API}/api/projects/${analysis.id}/ai/loop/stream`, base);
  let events = parseEvents(text);
  const clarify = events.find((event) => event.type === "clarify");
  if (clarify) {
    const options = Array.isArray(clarify.request?.options) ? clarify.request.options : [];
    const chosen =
      options.find((option: { instructionSuffix?: string }) =>
        /row.*col|grid|fen|array|matris/i.test(option.instructionSuffix ?? ""),
      ) ?? options[0];
    const suffix = typeof chosen?.instructionSuffix === "string" ? ` ${chosen.instructionSuffix}` : "";
    text = await postStream(`${API}/api/projects/${analysis.id}/ai/loop/stream`, {
      ...base,
      instruction: `${CONFIG.goal}${suffix}`,
      clarified: true,
    });
    events = parseEvents(text);
  }
  if (events.some((event) => event.type === "confirm")) {
    const intent = events.find((event) => event.type === "confirm")?.intent;
    text = await postStream(`${API}/api/projects/${analysis.id}/ai/loop/stream`, {
      ...base,
      confirmed: true,
      clarified: true,
      intent,
    });
    events = parseEvents(text);
  }
  const done = events.find((event) => event.type === "done")?.result;
  const error = events.find((event) => event.type === "error")?.message;
  const steps = events.filter((event) => event.type === "step").map((event) => event.step ?? {});
  let queue: any;
  try {
    queue = JSON.parse(await readFile(path.join(root, ".cie", "agent", "tasks.json"), "utf8"));
  } catch {
    queue = undefined;
  }
  const task = queue?.tasks?.[0];
  const hookFile = await readFile(path.join(root, CONFIG.hookFile), "utf8").catch(() => "");
  const status = task?.status ?? (done ? "unknown" : "error");
  const finished = done?.stoppedReason === "finished" && status === "done";
  const hook = /__cieProbe/.test(hookFile);
  const verified =
    task?.verification?.command === "verify_spec" ||
    done?.specCoverage?.complete === true ||
    task?.verification?.ok === true;
  const correct = hook && verified;
  return {
    run,
    project: root,
    status,
    stopped: done?.stoppedReason ?? "error",
    tokens: done?.tokenUsage?.totalTokens ?? task?.lifetimeTokens ?? 0,
    attempts: task?.attempts ?? 0,
    checklist: (task?.checklist ?? []).map((item: { id: string }) => item.id),
    changedFiles: done?.changedFiles ?? task?.changedFiles ?? [],
    steps: steps.map((step: { action?: string; ok?: boolean }) => `${step.action}:${step.ok}`),
    correct,
    falsePass: finished && !correct,
    falseFail: !finished && correct,
    ...(error ? { error } : {}),
  };
}

async function main(): Promise<void> {
  await mkdir(BASE, { recursive: true });
  const results: RunResult[] = [];
  for (let run = 1; run <= RUNS; run += 1) {
    try {
      const result = await runOnce(run);
      results.push(result);
      console.error(
        `run ${run}/${RUNS}: ${result.status} · ${result.tokens} tokens · hook/verified ${result.correct} · checklist ${result.checklist.length} · steps ${result.steps.join(",")}`,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      results.push({
        run,
        project: path.join(BASE, `run-${run}`),
        status: "error",
        stopped: "error",
        tokens: 0,
        attempts: 0,
        checklist: [],
        changedFiles: [],
        steps: [],
        correct: false,
        falsePass: false,
        falseFail: false,
        error: message,
      });
      console.error(`run ${run}/${RUNS}: ERROR ${message}`);
    }
  }
  console.log(
    JSON.stringify(
      {
        game: GAME,
        runs: RUNS,
        goal: CONFIG.goal,
        base: BASE,
        results,
        totals: {
          falsePass: results.filter((result) => result.falsePass).length,
          falseFail: results.filter((result) => result.falseFail).length,
          completed: results.filter((result) => result.status === "done").length,
          correct: results.filter((result) => result.correct).length,
          tokens: results.reduce((sum, result) => sum + result.tokens, 0),
          avgTokens: Math.round(
            results.reduce((sum, result) => sum + result.tokens, 0) /
              Math.max(1, results.filter((result) => result.tokens > 0).length),
          ),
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
