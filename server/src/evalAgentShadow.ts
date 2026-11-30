import { cp, mkdir, readFile, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const exec = promisify(execFile);
const API = process.env.CIE_API ?? "http://127.0.0.1:4317";
const argRuns = process.argv.includes("--runs")
  ? process.argv[process.argv.indexOf("--runs") + 1]
  : undefined;
const RUNS = Number(process.env.SHADOW_RUNS ?? argRuns ?? 3);
const STAMP = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
const BASE = path.join(os.homedir(), "Desktop", "BAD", `agent-shadow-${STAMP}`);
const FIXTURE =
  process.env.SHADOW_FIXTURE ??
  path.join(os.homedir(), "Desktop", "BAD", "spec-atoms-20261130-3");
const GOAL = [
  "Üç ayrı değişiklik yap:",
  "1) styles.css içinde h1 rengini kırmızı yap.",
  "2) index.html içindeki #hint metnini 'Hazır' yap.",
  "3) #go düğmesinin metnini 'Git' yap.",
].join("\n");

interface RunResult {
  run: number;
  project: string;
  status: string;
  stopped: string;
  tokens: number;
  attempts: number;
  checklist: string[];
  coverage?: unknown;
  changedFiles: string[];
  steps: string[];
  correct: boolean;
  falsePass: boolean;
  falseFail: boolean;
  harnessBlame: number;
  browserChecks: number;
  manualSpecChecks: number;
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

async function correct(root: string): Promise<boolean> {
  const html = await readFile(path.join(root, "index.html"), "utf8").catch(() => "");
  const css = await readFile(path.join(root, "styles.css"), "utf8").catch(() => "");
  const red = /h1\s*\{[^}]*color\s*:\s*(?:red|#f00\b|#ff0000\b|rgb\(\s*255\s*,\s*0\s*,\s*0\s*\))/is.test(css);
  const hint = /id=["']hint["'][^>]*>\s*Hazır\s*</i.test(html);
  const go = /id=["']go["'][^>]*>\s*Git\s*</i.test(html);
  return red && hint && go;
}

async function runOnce(run: number): Promise<RunResult> {
  const root = path.join(BASE, `run-${run}`);
  await rm(root, { recursive: true, force: true });
  await cp(FIXTURE, root, {
    recursive: true,
    filter: (source) => !/[\\/](?:\.git|\.cie)(?:[\\/]|$)/.test(source),
  });
  await exec("git", ["init", "-q"], { cwd: root });
  await exec("git", ["add", "-A"], { cwd: root });
  await exec(
    "git",
    ["-c", "user.name=B.A.D Shadow", "-c", "user.email=shadow@local", "commit", "-qm", "chore: shadow fixture"],
    { cwd: root },
  );
  const analysis = await postJson(`${API}/api/analyze`, { path: root });
  if (!analysis?.id) throw new Error("analyze returned no project id");
  const base = {
    instruction: GOAL,
    workspaceMode: "build",
    language: "tr",
    maxTasks: 4,
    maxMinutes: 8,
    allowWrite: true,
    allowCommands: true,
    specVerify: true,
  };
  let text = await postStream(`${API}/api/projects/${analysis.id}/ai/loop/stream`, base);
  let events = parseEvents(text);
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
  const logs = events.filter((event) => event.type === "log").map((event) => event.entry ?? {});
  const steps = events.filter((event) => event.type === "step").map((event) => event.step ?? {});
  let queue: any;
  try {
    queue = JSON.parse(await readFile(path.join(root, ".cie", "agent", "tasks.json"), "utf8"));
  } catch {
    queue = undefined;
  }
  const task = queue?.tasks?.[0];
  const ok = await correct(root);
  const status = task?.status ?? (done ? "unknown" : "error");
  const finished = done?.stoppedReason === "finished" && status === "done";
  return {
    run,
    project: root,
    status,
    stopped: done?.stoppedReason ?? "error",
    tokens: done?.tokenUsage?.totalTokens ?? task?.lifetimeTokens ?? 0,
    attempts: task?.attempts ?? 0,
    checklist: (task?.checklist ?? []).map((item: { id: string }) => item.id),
    coverage: done?.specCoverage ?? task?.verification,
    changedFiles: done?.changedFiles ?? task?.changedFiles ?? [],
    steps: steps.map((step: { action?: string; ok?: boolean }) => `${step.action}:${step.ok}`),
    correct: ok,
    falsePass: finished && !ok,
    falseFail: !finished && ok,
    harnessBlame: logs.filter((entry) => /blame\s+harness|C\s*·\s*harness/i.test(`${entry.detail ?? ""}`)).length,
    browserChecks: steps.filter((step: { action?: string }) => step.action === "browser_check").length,
    manualSpecChecks: steps.filter((step: { action?: string }) => step.action === "verify_spec").length,
    ...(error ? { error } : {}),
  };
}

async function main(): Promise<void> {
  const exists = await stat(FIXTURE).catch(() => null);
  if (!exists) throw new Error(`fixture not found: ${FIXTURE}`);
  await mkdir(BASE, { recursive: true });
  const results: RunResult[] = [];
  for (let run = 1; run <= RUNS; run += 1) {
    try {
      let result: RunResult | undefined;
      let lastError: unknown;
      for (let attempt = 1; attempt <= 3 && !result; attempt += 1) {
        try {
          result = await runOnce(run);
        } catch (error) {
          lastError = error;
          const message = error instanceof Error ? error.message : String(error);
          if (!/fetch failed|terminated|econn|socket|503|502/i.test(message) || attempt === 3) {
            throw error;
          }
          console.error(`run ${run}: transient ${message}; retry ${attempt}/3`);
          await new Promise((resolve) => setTimeout(resolve, 5_000));
        }
      }
      if (!result) throw lastError;
      results.push(result);
      console.error(
        `run ${run}/${RUNS}: ${result.status} · ${result.tokens} tokens · checklist ${result.checklist.length} · correct ${result.correct} · browser ${result.browserChecks}`,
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
        harnessBlame: 0,
        browserChecks: 0,
        manualSpecChecks: 0,
        error: message,
      });
      console.error(`run ${run}/${RUNS}: ERROR ${message}`);
    }
  }
  console.log(
    JSON.stringify(
      {
        runs: RUNS,
        goal: GOAL,
        fixture: FIXTURE,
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
          harnessBlame: results.reduce((sum, result) => sum + result.harnessBlame, 0),
          browserChecks: results.reduce((sum, result) => sum + result.browserChecks, 0),
          manualSpecChecks: results.reduce((sum, result) => sum + result.manualSpecChecks, 0),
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
