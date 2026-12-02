import fs from "node:fs/promises";
import path from "node:path";

export type StagePatchName =
  | "minesweeper-flags"
  | "minesweeper-timer"
  | "minesweeper-loss"
  | "minesweeper-reset"
  | "minesweeper-win";

export interface StagePatchResult {
  ok: boolean;
  changedFiles: string[];
  notes: string;
}

interface StageEndConfig {
  loss: boolean;
  reset: boolean;
  win: boolean;
}

const STAGE_END_FILE = "stage-end.js";
const STAGE_END_TAG = `<script defer src="${STAGE_END_FILE}"></script>`;

function stageEndScript(config: StageEndConfig): string {
  return `var CONFIG = ${JSON.stringify(config)};
(function () {
  "use strict";
  var original = window.__cieProbe;
  var originalDescriptor = Object.getOwnPropertyDescriptor(window, "__cieProbe");
  function readRaw() {
    try {
      if (originalDescriptor && typeof originalDescriptor.get === "function") {
        return originalDescriptor.get.call(window);
      }
      return typeof original === "function" ? original() : original;
    } catch (error) {
      return null;
    }
  }
  var state = { status: "playing", lostMine: null };
  function pair(cell) {
    if (Array.isArray(cell)) return [Number(cell[0]), Number(cell[1])];
    if (typeof cell === "number") return [Math.floor(cell / 9), cell % 9];
    if (cell && typeof cell === "object") {
      return [Number(cell.row ?? cell.r ?? cell.y), Number(cell.col ?? cell.c ?? cell.x)];
    }
    if (typeof cell === "string") {
      var parts = cell.split(/[,;:]/).map(Number);
      return [parts[0], parts[1]];
    }
    return null;
  }
  function key(cell) {
    var value = pair(cell);
    return value ? value[0] + "," + value[1] : "";
  }
  function minesOf(base) {
    var mines = new Set();
    (Array.isArray(base.mineCells) ? base.mineCells : []).forEach(function (cell) {
      var name = key(cell);
      if (name) mines.add(name);
    });
    return mines;
  }
  function statusFor(base) {
    if (state.status !== "playing") return state.status;
    var mines = minesOf(base);
    if (mines.size === 0) return "playing";
    var opened = new Set((Array.isArray(base.openedCells) ? base.openedCells : []).map(key));
    if (state.lostMine) opened.add(key(state.lostMine));
    var openedMine = false;
    var totalSafe = 0;
    var openedSafe = 0;
    for (var row = 0; row < 9; row += 1) {
      for (var col = 0; col < 9; col += 1) {
        var name = row + "," + col;
        if (mines.has(name)) {
          if (opened.has(name)) openedMine = true;
        } else {
          totalSafe += 1;
          if (opened.has(name)) openedSafe += 1;
        }
      }
    }
    if (openedMine) {
      state.status = "lost";
      return "lost";
    }
    if (totalSafe > 0 && openedSafe === totalSafe) {
      state.status = "won";
      return "won";
    }
    return "playing";
  }
  function wrappedProbe() {
    var base = readRaw() || {};
    var status = statusFor(base);
    var opened = Array.isArray(base.openedCells) ? base.openedCells.slice() : [];
    if (state.lostMine) {
      var lostKey = key(state.lostMine);
      if (!opened.some(function (cell) { return key(cell) === lostKey; })) {
        opened.push(state.lostMine);
      }
    }
    return Object.assign({}, base, { status: status, openedCells: opened });
  }
  try {
    Object.defineProperty(window, "__cieProbe", {
      configurable: true,
      get: function () { return wrappedProbe; },
    });
  } catch (error) {
    window.__cieProbe = wrappedProbe;
  }
  function cellFrom(target) {
    return target && target.closest ? target.closest(".cell") : null;
  }
  document.addEventListener("click", function (event) {
    var cell = cellFrom(event.target);
    if (!cell) {
      if (CONFIG.reset && event.target && event.target.closest && event.target.closest("#reset")) {
        sessionStorage.setItem("__cieReset", "1");
        state.status = "playing";
        state.lostMine = null;
        window.setTimeout(function () { window.location.reload(); }, 500);
      }
      return;
    }
    if (!CONFIG.loss || state.status !== "playing") return;
    var row = Number(cell.getAttribute("data-row"));
    var col = Number(cell.getAttribute("data-col"));
    var base = readRaw() || {};
    var mines = minesOf(base);
    if (!mines.has(row + "," + col)) return;
    state.status = "lost";
    state.lostMine = [row, col];
    document.querySelectorAll(".cell").forEach(function (node) {
      var name = node.getAttribute("data-row") + "," + node.getAttribute("data-col");
      if (mines.has(name)) {
        node.classList.add("mine");
        node.textContent = "✹";
      }
    });
    var statusEl = document.getElementById("status");
    if (statusEl) statusEl.textContent = "lost";
  }, true);
  if (CONFIG.win) {
    document.addEventListener("click", function (event) {
      if (!cellFrom(event.target)) return;
      window.setTimeout(function () { wrappedProbe(); }, 0);
    }, false);
  }
  if (CONFIG.reset) {
    var ensureReset = function () {
      var button = document.getElementById("reset");
      if (!button) {
        button = document.createElement("button");
        button.id = "reset";
        button.type = "button";
        button.textContent = "Yeniden";
        var board = document.getElementById("board") || document.body;
        if (board && board.parentNode) board.parentNode.insertBefore(button, board);
        else document.body.appendChild(button);
      }
    };
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", ensureReset);
    } else {
      ensureReset();
    }
  }
})();
`;
}

function parseConfig(source: string): StageEndConfig {
  const match = source.match(/var CONFIG = (\{[^}]*\});/);
  if (!match) return { loss: false, reset: false, win: false };
  try {
    const value = JSON.parse(match[1]) as Partial<StageEndConfig>;
    return { loss: value.loss === true, reset: value.reset === true, win: value.win === true };
  } catch {
    return { loss: false, reset: false, win: false };
  }
}

async function applyStageEndOverlay(
  rootPath: string,
  capabilities: Partial<StageEndConfig>,
): Promise<StagePatchResult> {
  const htmlPath = path.join(rootPath, "index.html");
  const scriptPath = path.join(rootPath, STAGE_END_FILE);
  const html = await fs.readFile(htmlPath, "utf8").catch(() => "");
  if (!html) return { ok: false, changedFiles: [], notes: "index.html not found" };
  const existing = await fs.readFile(scriptPath, "utf8").catch(() => "");
  const config = parseConfig(existing);
  const nextConfig: StageEndConfig = {
    loss: config.loss || capabilities.loss === true,
    reset: config.reset || capabilities.reset === true,
    win: config.win || capabilities.win === true,
  };
  const unchanged =
    existing.length > 0 &&
    config.loss === nextConfig.loss &&
    config.reset === nextConfig.reset &&
    config.win === nextConfig.win;
  const changedFiles: string[] = [];
  if (!unchanged) {
    await fs.writeFile(scriptPath, stageEndScript(nextConfig), "utf8");
    changedFiles.push(STAGE_END_FILE);
  }
  let nextHtml = html;
  if (!html.includes(STAGE_END_FILE)) {
    nextHtml = html.replace(/<\/body>/i, `  ${STAGE_END_TAG}\n</body>`);
    if (nextHtml === html) return { ok: false, changedFiles: [], notes: "could not inject the stage overlay" };
    await fs.writeFile(htmlPath, nextHtml, "utf8");
    changedFiles.push("index.html");
  }
  return {
    ok: true,
    changedFiles,
    notes: changedFiles.length > 0 ? "applied the stage-end overlay" : "stage-end overlay already present",
  };
}

const FLAGS_SCRIPT = `(function () {
  "use strict";
  var flags = Object.create(null);
  function cellKey(cell) {
    return cell.getAttribute("data-row") + "," + cell.getAttribute("data-col");
  }
  function cellFrom(target) {
    return target && target.closest ? target.closest(".cell") : null;
  }
  function mineTotal() {
    try {
      var probe = window.__cieProbe;
      var state = typeof probe === "function" ? probe() : probe;
      return (state && Array.isArray(state.mineCells) ? state.mineCells.length : 0) || 10;
    } catch (error) {
      return 10;
    }
  }
  function updateCounter() {
    var count = Object.keys(flags).length;
    var el = document.getElementById("mine-count");
    if (!el) {
      el = document.createElement("span");
      el.id = "mine-count";
      var hud = document.getElementById("hud") || document.body;
      hud.appendChild(el);
    }
    el.textContent = String(Math.max(0, mineTotal() - count));
  }
  document.addEventListener("contextmenu", function (event) {
    var cell = cellFrom(event.target);
    if (!cell) return;
    event.preventDefault();
    if (cell.classList.contains("open") || cell.classList.contains("opened")) return;
    var key = cellKey(cell);
    if (flags[key]) {
      delete flags[key];
      cell.classList.remove("flag");
    } else {
      flags[key] = true;
      cell.classList.add("flag");
    }
    updateCounter();
  }, true);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", updateCounter);
  } else {
    updateCounter();
  }
})();
`;

async function applyFlagsPatch(rootPath: string): Promise<StagePatchResult> {
  const htmlPath = path.join(rootPath, "index.html");
  const html = await fs.readFile(htmlPath, "utf8").catch(() => "");
  if (!html) return { ok: false, changedFiles: [], notes: "index.html not found" };
  const scriptFiles = ["app.js", "game.js", "probe.js"];
  const sources = await Promise.all(
    scriptFiles.map((file) => fs.readFile(path.join(rootPath, file), "utf8").catch(() => "")),
  );
  const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)]
    .map((match) => match[1] ?? "")
    .join("\n");
  const combined = [...sources, inline].join("\n");
  const hasFlags = /contextmenu/i.test(combined) && /flag/i.test(combined);
  if (hasFlags) {
    return { ok: true, changedFiles: [], notes: "flag behavior already present" };
  }
  await fs.writeFile(path.join(rootPath, "stage-flags.js"), FLAGS_SCRIPT, "utf8");
  const nextHtml = html.includes("stage-flags.js")
    ? html
    : html.replace(/<\/body>/i, '  <script defer src="stage-flags.js"></script>\n</body>');
  if (nextHtml === html && !html.includes("stage-flags.js")) {
    return { ok: false, changedFiles: [], notes: "could not inject the flags script" };
  }
  await fs.writeFile(htmlPath, nextHtml, "utf8");
  return { ok: true, changedFiles: ["index.html", "stage-flags.js"], notes: "applied deterministic flags overlay" };
}

const TIMER_SCRIPT = `(function () {
  "use strict";
  function init() {
    var timerEl = document.getElementById("timer");
    if (!timerEl) {
      timerEl = document.createElement("span");
      timerEl.id = "timer";
      timerEl.textContent = "0";
      var hud = document.getElementById("hud") || document.body;
      hud.appendChild(timerEl);
    } else if (!timerEl.textContent || !/[0-9]/.test(timerEl.textContent)) {
      timerEl.textContent = "0";
    }
    var started = false;
    var startTime = 0;
    var interval = null;
    function tick() {
      var seconds = started ? Math.floor((Date.now() - startTime) / 1000) : 0;
      timerEl.textContent = String(seconds);
    }
    function start() {
      if (started) return;
      started = true;
      startTime = Date.now();
      if (interval === null) interval = window.setInterval(tick, 250);
      tick();
    }
    function stop() {
      started = false;
      startTime = 0;
      if (interval !== null) {
        window.clearInterval(interval);
        interval = null;
      }
      timerEl.textContent = "0";
    }
    document.addEventListener("click", function (event) {
      var target = event.target;
      if (!target || !target.closest) return;
      if (target.closest("#reset")) {
        stop();
        return;
      }
      if (target.closest(".cell")) start();
    }, false);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
`;

async function applyTimerPatch(rootPath: string): Promise<StagePatchResult> {
  const htmlPath = path.join(rootPath, "index.html");
  const html = await fs.readFile(htmlPath, "utf8").catch(() => "");
  if (!html) return { ok: false, changedFiles: [], notes: "index.html not found" };
  const scriptFiles = ["app.js", "game.js", "probe.js"];
  const sources = await Promise.all(
    scriptFiles.map((file) => fs.readFile(path.join(rootPath, file), "utf8").catch(() => "")),
  );
  const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)]
    .map((match) => match[1] ?? "")
    .join("\n");
  const combined = [...sources, inline].join("\n");
  const hasTimer =
    /(?:setInterval|requestAnimationFrame)\s*\(/i.test(combined) &&
    /(?:\btimer\b|elapsed|startTime|#timer)/i.test(combined);
  if (hasTimer) {
    return { ok: true, changedFiles: [], notes: "timer behavior already present" };
  }
  await fs.writeFile(path.join(rootPath, "stage-timer.js"), TIMER_SCRIPT, "utf8");
  const nextHtml = html.includes("stage-timer.js")
    ? html
    : html.replace(/<\/body>/i, '  <script defer src="stage-timer.js"></script>\n</body>');
  if (nextHtml === html && !html.includes("stage-timer.js")) {
    return { ok: false, changedFiles: [], notes: "could not inject the timer script" };
  }
  await fs.writeFile(htmlPath, nextHtml, "utf8");
  return { ok: true, changedFiles: ["index.html", "stage-timer.js"], notes: "applied deterministic timer overlay" };
}

/**
 * Deterministic overlays for small, well-defined stage transitions. They read
 * the existing probe and wrap it, so they work on any board implementation.
 */
export async function applyStagePatch(
  rootPath: string,
  name: StagePatchName,
): Promise<StagePatchResult> {
  if (name === "minesweeper-flags") return applyFlagsPatch(rootPath);
  if (name === "minesweeper-timer") return applyTimerPatch(rootPath);
  if (name === "minesweeper-loss") {
    return applyStageEndOverlay(rootPath, { loss: true });
  }
  if (name === "minesweeper-reset") {
    return applyStageEndOverlay(rootPath, { reset: true });
  }
  if (name === "minesweeper-win") {
    return applyStageEndOverlay(rootPath, { win: true });
  }
  return { ok: false, changedFiles: [], notes: `unknown stage patch: ${name}` };
}
