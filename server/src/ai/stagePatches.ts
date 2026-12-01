import fs from "node:fs/promises";
import path from "node:path";

export type StagePatchName = "minesweeper-loss" | "minesweeper-reset" | "minesweeper-win";

export interface StagePatchResult {
  ok: boolean;
  changedFiles: string[];
  notes: string;
}

/**
 * Deterministic patch templates for small, well-defined stage transitions.
 * They are intentionally narrow: a marker must exist, and the patch is applied
 * with exact string replacement. No model is involved.
 */
export async function applyStagePatch(
  rootPath: string,
  name: StagePatchName,
): Promise<StagePatchResult> {
  if (name === "minesweeper-reset") {
    return applyResetPatch(rootPath);
  }
  if (name === "minesweeper-win") {
    return applyWinPatch(rootPath);
  }
  if (name !== "minesweeper-loss") {
    return { ok: false, changedFiles: [], notes: `unknown stage patch: ${name}` };
  }
  const file = await fs.readFile(path.join(rootPath, "app.js"), "utf8").catch(() => "");
  if (!file) return { ok: false, changedFiles: [], notes: "app.js not found" };
  if (file.includes("state.status = \"lost\"")) {
    return { ok: true, changedFiles: [], notes: "loss behavior already present" };
  }
  const marker = `    if (isOpened(row, col) || isFlagged(row, col)) return;
    reveal(row, col);`;
  if (!file.includes(marker)) {
    return { ok: false, changedFiles: [], notes: "openCell marker not found" };
  }
  const replacement = `    if (isOpened(row, col) || isFlagged(row, col)) return;
    if (isMine(row, col)) {
      state.status = "lost";
      state.openedCells.push([row, col]);
      state.mineCells.forEach(function (m) {
        cells[m[0]][m[1]].classList.add("mine");
        cells[m[0]][m[1]].textContent = "✹";
      });
      statusEl.textContent = "lost";
      return;
    }
    reveal(row, col);`;
  const next = file.replace(marker, replacement);
  if (next === file) return { ok: false, changedFiles: [], notes: "loss patch did not apply" };
  await fs.writeFile(path.join(rootPath, "app.js"), next, "utf8");
  return { ok: true, changedFiles: ["app.js"], notes: "applied deterministic loss patch" };
}

async function applyResetPatch(rootPath: string): Promise<StagePatchResult> {
  const appPath = path.join(rootPath, "app.js");
  const htmlPath = path.join(rootPath, "index.html");
  const [app, html] = await Promise.all([
    fs.readFile(appPath, "utf8").catch(() => ""),
    fs.readFile(htmlPath, "utf8").catch(() => ""),
  ]);
  if (!app || !html) return { ok: false, changedFiles: [], notes: "app.js/index.html not found" };
  if (app.includes('resetEl.addEventListener("click", resetGame)')) {
    return { ok: true, changedFiles: [], notes: "reset behavior already present" };
  }
  if (!app.includes("  function openCell(row, col) {")) {
    return { ok: false, changedFiles: [], notes: "openCell marker not found" };
  }
  const resetCode = `  function resetGame() {
    if (timerId !== null) window.clearInterval(timerId);
    timerId = null;
    placed = false;
    state = {
      width: WIDTH,
      height: HEIGHT,
      status: "playing",
      mineCells: [],
      openedCells: [],
      flaggedCells: [],
      started: false,
      startTime: 0,
      elapsed: 0
    };
    for (var row = 0; row < HEIGHT; row++) {
      for (var col = 0; col < WIDTH; col++) {
        var cell = cells[row][col];
        cell.classList.remove("opened", "flagged", "mine");
        cell.textContent = "";
        cell.removeAttribute("data-adjacent");
      }
    }
    statusEl.textContent = "Oyun sürüyor";
    updateHud();
  }

  function openCell(row, col) {`;
  let nextApp = app.replace("  function openCell(row, col) {", resetCode);
  if (nextApp === app) return { ok: false, changedFiles: [], notes: "reset insert failed" };
  nextApp = nextApp.replace(
    "  buildBoard();\n  updateHud();",
    `  var resetEl = document.getElementById("reset");
  if (resetEl) resetEl.addEventListener("click", resetGame);
  buildBoard();
  updateHud();`,
  );
  const nextHtml = html.includes('id="reset"')
    ? html
    : html.replace('  <div id="board"', '  <button id="reset" type="button">Yeniden</button>\n  <div id="board"');
  if (nextApp === app || (!html.includes('id="reset"') && nextHtml === html)) {
    return { ok: false, changedFiles: [], notes: "reset patch did not apply" };
  }
  await fs.writeFile(appPath, nextApp, "utf8");
  await fs.writeFile(htmlPath, nextHtml, "utf8");
  return { ok: true, changedFiles: ["app.js", "index.html"], notes: "applied deterministic reset patch" };
}

async function applyWinPatch(rootPath: string): Promise<StagePatchResult> {
  const appPath = path.join(rootPath, "app.js");
  const app = await fs.readFile(appPath, "utf8").catch(() => "");
  if (!app) return { ok: false, changedFiles: [], notes: "app.js not found" };
  if (app.includes('state.status = "won"')) {
    return { ok: true, changedFiles: [], notes: "win behavior already present" };
  }
  if (!app.includes("  function openCell(row, col) {")) {
    return { ok: false, changedFiles: [], notes: "openCell marker not found" };
  }
  const winCode = `  function checkWin() {
    if (state.status !== "playing") return;
    var safe = 0;
    for (var row = 0; row < HEIGHT; row++) {
      for (var col = 0; col < WIDTH; col++) {
        if (!isMine(row, col) && isOpened(row, col)) safe++;
      }
    }
    if (safe === WIDTH * HEIGHT - MINE_COUNT) {
      state.status = "won";
      if (timerId !== null) window.clearInterval(timerId);
      statusEl.textContent = "won";
    }
  }

  function openCell(row, col) {`;
  let next = app.replace("  function openCell(row, col) {", winCode);
  if (next === app) return { ok: false, changedFiles: [], notes: "win insert failed" };
  next = next.replace("    reveal(row, col);\n  }", "    reveal(row, col);\n    checkWin();\n  }");
  if (next === app) return { ok: false, changedFiles: [], notes: "win call insert failed" };
  await fs.writeFile(appPath, next, "utf8");
  return { ok: true, changedFiles: ["app.js"], notes: "applied deterministic win patch" };
}
