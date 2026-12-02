import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { runBrowserCheck } from "./browserCheck";

const exec = promisify(execFile);
const API = process.env.CIE_API ?? "http://127.0.0.1:4317";
const STAMP = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
const BASE = path.join(os.homedir(), "Desktop", "BAD", `product-path-${STAMP}`);
const TEMPLATE = path.join(os.homedir(), "Desktop", "BAD", "blank-build-template");
const GOAL = [
  "Basit bir yapılacaklar sayfası oluştur.",
  "Başlık 'Görevler' olsun.",
  "Bir metin girişi ve 'Ekle' butonu olsun.",
  "Butona basınca girişteki metin listeye eklensin.",
  "Liste öğeleri görünür olsun.",
].join("\n");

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
            : ext === ".css"
              ? "text/css; charset=utf-8"
              : "application/octet-stream",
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

async function main(): Promise<void> {
  await rm(BASE, { recursive: true, force: true });
  await mkdir(BASE, { recursive: true });
  await cp(TEMPLATE, BASE, { recursive: true });
  await exec("git", ["init", "-q"], { cwd: BASE });
  await exec("git", ["add", "-A"], { cwd: BASE });
  await exec(
    "git",
    ["-c", "user.name=B.A.D Product", "-c", "user.email=product@local", "commit", "-qm", "chore: blank"],
    { cwd: BASE },
  );
  const analysis = await postJson(`${API}/api/analyze`, { path: BASE });
  if (!analysis?.id) throw new Error("analyze returned no project id");
  const text = await postStream(`${API}/api/projects/${analysis.id}/ai/loop/stream`, {
    instruction: GOAL,
    workspaceMode: "build",
    language: "tr",
    maxTasks: 4,
    maxMinutes: 8,
    allowWrite: true,
    allowCommands: true,
    confirmed: true,
    clarified: true,
    // No specVerify: the product default must enable it for build requests.
  });
  const events = parseEvents(text);
  const done = events.find((event) => event.type === "done")?.result;
  const error = events.find((event) => event.type === "error")?.message;
  let queue: any = null;
  try {
    queue = JSON.parse(await readFile(path.join(BASE, ".cie", "agent", "tasks.json"), "utf8"));
  } catch {
    queue = null;
  }
  const task = queue?.tasks?.[0];
  const server = await serve(BASE);
  let checked;
  try {
    checked = await runBrowserCheck("product-path", BASE, {
      url: server.url,
      steps: [
        {
          action: "eval",
          value: "document.querySelectorAll('input').length >= 1 ? 'input=yes' : 'input=no'",
          expectText: "input=yes",
        },
        {
          action: "fill",
          selector: "input",
          value: "Süt al",
        },
        {
          action: "eval",
          value:
            "(() => { const buttons = [...document.querySelectorAll('button')]; const target = buttons.find((b) => /ekle/i.test(b.textContent || '')) || buttons[0]; if (!target) return 'button=no'; target.click(); return 'button=yes'; })()",
          expectText: "button=yes",
        },
        {
          action: "eval",
          value: "document.body.innerText.includes('Süt al') ? 'item=yes' : 'item=no'",
          expectText: "item=yes",
        },
      ],
    });
  } finally {
    await server.close();
  }
  console.log(
    JSON.stringify(
      {
        base: BASE,
        status: task?.status ?? (done ? "unknown" : "error"),
        tokens: done?.tokenUsage?.totalTokens ?? task?.lifetimeTokens ?? 0,
        spec: Boolean(queue?.spec),
        behaviors: queue?.spec?.behaviors?.length ?? 0,
        verification: task?.verification ?? null,
        browserOk: checked.ok,
        browserSummary: checked.summary.slice(0, 800),
        error: error ?? null,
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
