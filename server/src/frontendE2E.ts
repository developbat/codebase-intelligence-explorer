import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";
import { browserExecutable } from "./browserCheck";

const API = process.env.CIE_API ?? "http://127.0.0.1:4317";
const UI = process.env.CIE_UI ?? "http://localhost:5173";

async function createFixtureProject(): Promise<{ root: string; id: string }> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "bad-ui-e2e-"));
  await fs.writeFile(
    path.join(root, "index.html"),
    [
      "<!doctype html>",
      '<html lang="tr"><head><meta charset="utf-8"><title>UI E2E</title></head>',
      '<body><h1 id="title">Eski başlık</h1><script src="app.js"></script></body></html>',
    ].join("\n"),
  );
  await fs.writeFile(path.join(root, "app.js"), "document.title = 'UI E2E';\n");
  const response = await fetch(`${API}/api/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path: root }),
  });
  if (!response.ok) {
    throw new Error(`Could not analyze E2E fixture: ${response.status} ${await response.text()}`);
  }
  const analysis = (await response.json()) as { id?: string };
  if (!analysis.id) throw new Error("Analyze did not return a project id.");
  return { root, id: analysis.id };
}

function sse(events: unknown[]): string {
  return `${events.map((event) => JSON.stringify(event)).join("\n")}\n`;
}

async function run(): Promise<void> {
  const fixture = await createFixtureProject();
  const longSummary = [
    "## Sonuç",
    "Başlık isteğe göre güncellendi ve gerçek sayfada doğrulandı.",
    "",
    "## Değişiklik",
    "- `index.html`: başlık metni güncellendi.",
    "- `app.js`: mevcut davranış korundu.",
    "",
    "## Doğrulama",
    "- `#title` gerçek sayfada beklenen metni gösteriyor.",
    "- Konsol hatası yok.",
    "- Değişen dosya yalnızca `index.html`.",
    "",
    "## Notlar",
    "Bu uzun cevap, Show less ve Details rozetlerinin görünmesini sağlar.",
    "Ek satır 1: kullanıcıya gösterilen özet.",
    "Ek satır 2: doğrulama kanıtı.",
  ].join("\n");

  const doneResult = {
    instruction: "Başlığı değiştir",
    summary: longSummary,
    steps: [
      {
        index: 1,
        action: "replace_in_file",
        args: { path: "index.html" },
        observation: "Replaced one snippet in index.html.",
        ok: true,
        durationMs: 12,
      },
      {
        index: 2,
        action: "browser_check",
        args: { path: "index.html" },
        observation: "Browser check passed. PASS #title",
        ok: true,
        durationMs: 120,
      },
    ],
    changedFiles: [],
    // The final verification retry may change nothing; the queue still owns
    // the files written by earlier attempts. The UI must use this fallback.
    taskQueue: {
      tasks: [{ changedFiles: ["index.html"] }],
    },
    ranCommands: [],
    stoppedReason: "finished" as const,
    provider: "e2e",
    model: "e2e-model",
    createdAt: new Date().toISOString(),
    planPath: ".cie/agent/plans/e2e.md",
    tokenUsage: { inputTokens: 1000, outputTokens: 50, totalTokens: 1050 },
    costUsd: 0.001,
  };

  let streamCalls = 0;
  const browser = await chromium.launch({
    headless: true,
    executablePath: await browserExecutable(),
  });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await context.addInitScript((projectId) => {
      localStorage.setItem("cie:product", "studio");
      localStorage.setItem("cie:last-project", projectId);
      localStorage.setItem(`cie:studio-mode:${projectId}`, "build");
    }, fixture.id);
    const page = await context.newPage();
    await page.route(`**/api/projects/${fixture.id}/ai/loop/stream`, async (route) => {
      streamCalls += 1;
      if (streamCalls === 1) {
        await route.fulfill({
          status: 200,
          headers: { "Content-Type": "text/event-stream" },
          body: sse([
            {
              type: "clarify",
              request: {
                question: "Hangi rengi kullanayım?",
                options: [
                  { id: "opt-red", label: "Kırmızı", instructionSuffix: "Kırmızı yap." },
                ],
              },
            },
          ]),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
        body: sse([{ type: "done", result: doneResult }]),
      });
    });

    await page.goto(UI, { waitUntil: "domcontentloaded" });
    const composer = page.locator(".studio-composer-input-wrap textarea").first();
    await composer.waitFor({ state: "visible", timeout: 30_000 });
    await composer.fill("Başlığı değiştir");
    await composer.press("Enter");

    const clarify = page.locator(".studio-clarify");
    await clarify.waitFor({ state: "visible", timeout: 15_000 });
    assert.match(await clarify.innerText(), /Hangi rengi kullanayım\?/);

    const userMessages = page.locator(".studio-workflow-message.user");
    assert.equal(await userMessages.count(), 1, "the clarification must reuse one user bubble");
    assert.match(await userMessages.first().innerText(), /Başlığı değiştir/);
    const waiting = page.locator(".studio-user-status.is-waiting");
    assert.equal(await waiting.count(), 1);
    assert.match(await waiting.innerText(), /Needs answer|Yanıt bekliyor/);

    await page.getByRole("button", { name: "Kırmızı" }).click();
    const assistant = page.locator(".studio-workflow-message.assistant");
    await assistant.first().waitFor({ state: "visible", timeout: 15_000 });

    assert.equal(
      await userMessages.count(),
      1,
      "choosing a clarification option must not append a second user bubble",
    );

    const details = page.locator("details.studio-workflow-details").first();
    assert.equal(await details.count(), 1, "the answer must show a Details badge");
    assert.equal(await details.evaluate((element) => (element as HTMLDetailsElement).open), false);
    await details.locator("summary").first().click();
    assert.equal(await details.evaluate((element) => (element as HTMLDetailsElement).open), true);

    const planBadge = page.locator(".studio-plan-badge");
    assert.equal(await planBadge.count(), 1, "the answer must show a Plan badge");

    const showLess = page.locator(".studio-answer-toggle");
    assert.equal(await showLess.count(), 1, "a long answer must show the Show less badge");
    const answerBody = page.locator(".studio-answer-body").first();
    assert.match(await answerBody.getAttribute("class") ?? "", /is-expanded/);
    await showLess.click();
    assert.match(await answerBody.getAttribute("class") ?? "", /is-collapsed/);

    const activeRightTab = page.locator(".studio-right-tabs button.is-active").first();
    assert.match(
      await activeRightTab.innerText(),
      /Preview|Önizleme/,
      "a completed UI change must open the Preview tab even when the final retry changed no files",
    );

    console.log(
      "frontend E2E passed: clarification reuses one bubble, waiting state, Details toggle, Plan badge, Show less, Preview auto-open.",
    );
  } finally {
    await browser.close();
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
}

run().catch((error) => {
  console.error(error instanceof Error ? error.stack ?? error.message : error);
  process.exitCode = 1;
});
