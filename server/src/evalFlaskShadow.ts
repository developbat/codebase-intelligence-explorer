import { cp, mkdir, readFile, rm, symlink } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const exec = promisify(execFile);
const API = process.env.CIE_API ?? "http://127.0.0.1:4317";
const RUNS = Number(process.env.SHADOW_RUNS ?? 3);
const STAMP = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
const BASE = path.join(os.homedir(), "Desktop", "BAD", `flask-shadow-${STAMP}`);
const FIXTURE = path.join(os.homedir(), "Desktop", "BAD", "flask-shadow-template");
const VENV = path.join(
  os.homedir(),
  "Desktop",
  "BAD",
  "minimal-python-flask-20261129-2",
  ".venv",
);
const GOAL =
  'app.py içine /health endpoint\'i ekle ve JSON {"status":"ok"} döndürsün; test_app.py içine /health için 200 ve status ok doğrulayan bir unittest ekle. / rotası çalışmaya devam etsin.';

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
  testOutput?: string;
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

async function check(root: string): Promise<{ correct: boolean; testOutput: string }> {
  const app = await readFile(path.join(root, "app.py"), "utf8").catch(() => "");
  const test = await readFile(path.join(root, "test_app.py"), "utf8").catch(() => "");
  const hasRoute = /\/health/.test(app) && /status/.test(app) && /ok/.test(app);
  const hasTest = /\/health/.test(test);
  let testOutput = "";
  let testsPass = false;
  try {
    const result = await exec(path.join(VENV, "bin", "python"), ["-m", "unittest", "-q"], {
      cwd: root,
      timeout: 60_000,
    });
    testOutput = `${result.stdout}\n${result.stderr}`.slice(0, 800);
    testsPass = true;
  } catch (error) {
    testOutput = (error instanceof Error ? error.message : String(error)).slice(0, 800);
  }
  return { correct: hasRoute && hasTest && testsPass, testOutput };
}

async function runOnce(run: number): Promise<RunResult> {
  const root = path.join(BASE, `run-${run}`);
  await rm(root, { recursive: true, force: true });
  await cp(FIXTURE, root, { recursive: true });
  await symlink(VENV, path.join(root, ".venv"), "dir").catch(() => undefined);
  await exec("git", ["init", "-q"], { cwd: root });
  await exec("git", ["add", "-A"], { cwd: root });
  await exec(
    "git",
    ["-c", "user.name=B.A.D Shadow", "-c", "user.email=shadow@local", "commit", "-qm", "chore: flask fixture"],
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
  const steps = events.filter((event) => event.type === "step").map((event) => event.step ?? {});
  let queue: any;
  try {
    queue = JSON.parse(await readFile(path.join(root, ".cie", "agent", "tasks.json"), "utf8"));
  } catch {
    queue = undefined;
  }
  const task = queue?.tasks?.[0];
  const checked = await check(root);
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
    changedFiles: done?.changedFiles ?? task?.changedFiles ?? [],
    steps: steps.map((step: { action?: string; ok?: boolean }) => `${step.action}:${step.ok}`),
    correct: checked.correct,
    falsePass: finished && !checked.correct,
    falseFail: !finished && checked.correct,
    testOutput: checked.testOutput,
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
        `run ${run}/${RUNS}: ${result.status} · ${result.tokens} tokens · checklist ${result.checklist.length} · correct ${result.correct} · steps ${result.steps.join(",")}`,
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
