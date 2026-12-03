import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { runBrowserCheck } from "./browserCheck";
import { runOracle } from "./oracles";
import { PROBE_ADAPTER_EXPRESSION } from "./oracles/probes";

const exec = promisify(execFile);
const API = process.env.CIE_API ?? "http://127.0.0.1:4317";
const RUNS = Number(process.env.SHADOW_RUNS ?? 10);
const STAGE = process.env.SHADOW_STAGE ?? "1";
const EFFORT = process.env.SHADOW_EFFORT === "hard" ? "hard" : "standard";
const HAS_MINES =
  STAGE === "2" ||
  STAGE === "2a" ||
  STAGE === "2b" ||
  STAGE === "2c" ||
  STAGE === "3a" ||
  STAGE === "3b" ||
  STAGE === "3c" ||
  STAGE === "3c1";
const HAS_FLOOD =
  STAGE === "2b" ||
  STAGE === "2c" ||
  STAGE === "3a" ||
  STAGE === "3b" ||
  STAGE === "3c" ||
  STAGE === "3c1";
const STAMP = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
const BASE = path.join(
  os.homedir(),
  "Desktop",
  "BAD",
  `build-stage${STAGE}-${STAMP}${process.env.SHADOW_BASE_SUFFIX ?? ""}`,
);
const TEMPLATE = process.env.SHADOW_TEMPLATE_DIR
  ? path.resolve(process.env.SHADOW_TEMPLATE_DIR)
  : path.join(
  os.homedir(),
  "Desktop",
  "BAD",
  STAGE === "2b"
    ? "stage2a-base-template"
    : STAGE === "3c" || STAGE === "3c1"
      ? "stage3b-base-template"
      : STAGE === "2c" || STAGE === "3a" || STAGE === "3b"
        ? "stage2b-base-template"
        : "blank-build-template",
  );
const GOAL = STAGE === "3c"
  ? [
      "Minesweeper Aşama 3c: kazanma, kaybetme ve reset ekle.",
      "Mayına basınca status lost olsun; tüm güvenli hücreler açılınca status won olsun.",
      "#reset oyunu sıfırlasın: status playing, openedCells boş, flaggedCells boş, timer 0.",
      "Gizli window.__cieProbe width=9, height=9, status, mineCells, openedCells, flaggedCells, elapsedSeconds döndürsün.",
      "81 hücre, mayın, güvenli ilk tıklama, flood fill, sayılar, bayrak ve timer korunsun.",
    ].join("\n")
  : STAGE === "3b"
  ? [
      "Minesweeper Aşama 3b: mevcut oyuna timer ekle.",
      "Timer ilk tıklamada başlasın; #timer tam saniye tamsayısı göstersin (mm:ss değil), başlangıçta 0 yazsın.",
      "Gizli window.__cieProbe width=9, height=9, started ve elapsedSeconds döndürsün.",
      "81 hücre, 10 mayın, güvenli ilk tıklama, flood fill, komşu sayıları ve bayrak/sayaç korunsun.",
    ].join("\n")
  : STAGE === "3a"
  ? [
      "Minesweeper Aşama 3a: mevcut oyuna bayrak ve mayın sayacı ekle.",
      "Bir hücreye sağ tık (contextmenu) bayrak koyup kaldırsın; bayrak açılan hücreye konmasın.",
      "Mayın sayacı #mine-count, 10 - bayrak sayısını göstersin.",
      "81 hücre, 10 mayın, güvenli ilk tıklama, flood fill ve komşu sayıları korunsun.",
      "Gizli window.__cieProbe width=9, height=9, mineCells, openedCells, flaggedCells ve remainingMines döndürsün.",
    ].join("\n")
  : STAGE === "2c"
  ? [
      "Minesweeper Aşama 2c: yeni özellik ekleme; yalnızca preserve/regresyon doğrula.",
      "81 hücre, 10 mayın, güvenli ilk tıklama, açma + flood fill ve doğru komşu sayıları korunsun.",
      "Gizli window.__cieProbe width=9, height=9, mineCells, openedCells ve 9x9 adjacent matrisini döndürmeye devam etsin.",
      "Mevcut oyun davranışını değiştirme; doğrula ve bitir.",
    ].join("\n")
  : STAGE === "2b"
  ? [
      "Minesweeper Aşama 2b: mevcut mayın ve güvenli ilk tıklamaya açma + flood fill ekle.",
      "İlk tıklanan hücrenin komşu mayını olmasın; zero bölge flood fill ile açılsın.",
      "İlk tıklamadan sonra da her tıklama yeni bir güvenli hücre açsın; sonraki tıklamalar yok sayılmasın.",
      "Her açılan hücrenin komşu mayın sayısı doğru olsun; stage 2a davranışı korunsun.",
      "81 .cell ve gizli window.__cieProbe korunsun; probe width=9, height=9, mineCells, openedCells ve 9x9 adjacent sayı matrisini döndürsün.",
    ].join("\n")
  : STAGE === "2a"
  ? [
      "Minesweeper Aşama 2a: mevcut 9x9 iskelete yalnızca mayın ve güvenli ilk tıklama ekle.",
      "İlk tıklamadan sonra 10 mayın yerleştir; tıklanan ilk hücre asla mayın olmasın.",
      "İlk tıklanan hücre açılsın; flood fill, bayrak, süre ve komşu sayıları bu aşamada yok.",
      "81 .cell ve gizli window.__cieProbe korunsun; probe width=9, height=9, 10 mineCells ve tam 1 openedCells değerini [row, col] çiftleri olarak döndürsün.",
    ].join("\n")
  : STAGE === "2"
  ? [
      "Minesweeper Aşama 2: mevcut 9x9 iskelete mayın ve açma ekle.",
      "10 mayın yerleştir; ilk tıklama her zaman güvenli olsun.",
      "Bir hücreye tıklayınca hücre açılsın; komşu mayın yoksa flood fill çalışsın.",
      "81 .cell ve gizli window.__cieProbe korunsun; probe width=9, height=9, gerçek mineCells ve openedCells alanlarını [row, col] çiftleri olarak döndürsün.",
    ].join("\n")
  : [
      "Minesweeper Aşama 1: boş projede yalnızca iskeleti kur.",
      "9x9 tahta olsun; her hücre .cell sınıfında ve toplam 81 hücre olsun.",
      "Gizli window.__cieProbe ekle; width=9, height=9, mineCells=[] ve openedCells=[] döndürsün.",
      "Mayın, açma, bayrak, süre ve oyun mantığı bu aşamada yok.",
    ].join("\n");

const COVERS = [
  ...Array.from({ length: 12 }, (_, index) => `task-${index + 1}`),
  ...Array.from({ length: 12 }, (_, index) =>
    [1, 2, 3].flatMap((atom) => [
      `task-${index + 1}-a${atom}`,
      `task-${index + 1}-g${atom}`,
    ]),
  ).flat(),
  ...Array.from({ length: 12 }, (_, index) => `task-cov-${index + 1}`),
  ...Array.from({ length: 12 }, (_, index) =>
    [1, 2, 3].flatMap((atom) => [
      `task-cov-${index + 1}-a${atom}`,
      `task-cov-${index + 1}-g${atom}`,
    ]),
  ).flat(),
];
const SPEC = {
  spec: {
    id: "mine-stage1",
    rev: 1,
    behaviors: [
      {
        id: "b1",
        text: "The board has 81 cells",
        tier: "core",
        kind: "target",
        covers: COVERS,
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
        id: "b2",
        text: HAS_MINES
          ? "The first click is safe and opens a cell"
          : "The hidden probe returns a 9x9 empty state",
        tier: "core",
        kind: HAS_MINES ? "interaction" : "target",
        covers: COVERS,
        given: [],
        when: HAS_MINES ? [{ do: "click", ref: "Cell" }] : [],
        then: [],
        to: [],
        oracle: {
          name:
            STAGE === "2b" ||
            STAGE === "2c" ||
            STAGE === "3a" ||
            STAGE === "3b" ||
            STAGE === "3c" ||
            STAGE === "3c1"
              ? "minesweeper.floodFill"
              : HAS_MINES
                ? "minesweeper.safeFirstClick"
                : "minesweeper.probeShape",
        },
        provenance: "derived",
      },
      ...(HAS_FLOOD
        ? [
            {
              id: "b3",
              text: "A second click opens another safe cell",
              tier: "core" as const,
              kind: "interaction" as const,
              covers: COVERS,
              given: [],
              when: [
                { do: "click" as const, ref: "Cell" },
                { do: "openSafeCell" as const, ref: "Cell" },
              ],
              then: [],
              to: [],
              oracle: { name: "minesweeper.secondOpen" },
              provenance: "derived" as const,
            },
          ]
        : []),
      ...(STAGE === "3b"
        ? [
            {
              id: "b4",
              text: "The timer starts on the first click and advances",
              tier: "core" as const,
              kind: "interaction" as const,
              covers: COVERS,
              given: [],
              when: [
                { do: "click" as const, ref: "Cell" },
                { do: "wait" as const, ref: "Cell", value: "1200" },
              ],
              then: [],
              to: [],
              oracle: { name: "minesweeper.timer" },
              provenance: "derived" as const,
            },
          ]
        : []),
      ...(STAGE === "3b"
        ? [
            {
              id: "b6",
              text: "The timer starts at zero",
              tier: "core" as const,
              kind: "target" as const,
              covers: COVERS,
              given: [],
              when: [],
              then: [],
              to: [
                {
                  op: "eq" as const,
                  left: { read: "text" as const, ref: "Timer" },
                  right: { literal: "0", source: "user" as const },
                },
              ],
              provenance: "user" as const,
            },
            {
              id: "b5",
              text: "The timer element is visible",
              tier: "core" as const,
              kind: "target" as const,
              covers: COVERS,
              given: [],
              when: [],
              then: [],
              to: [
                {
                  op: "eq" as const,
                  left: { read: "visible" as const, ref: "Timer" },
                  right: { literal: true, source: "user" as const },
                },
              ],
              provenance: "user" as const,
            },
          ]
        : []),
      ...(STAGE === "3c"
        ? [
            {
              id: "b7",
              text: "Opening a mine loses the game",
              tier: "core" as const,
              kind: "interaction" as const,
              covers: COVERS,
              given: [],
              when: [
                { do: "click" as const, ref: "Cell" },
                { do: "loseGame" as const, ref: "Cell" },
              ],
              then: [],
              to: [],
              oracle: { name: "minesweeper.outcome", expect: "lost" as const },
              provenance: "derived" as const,
            },
            {
              id: "b8",
              text: "Opening every safe cell wins the game",
              tier: "core" as const,
              kind: "interaction" as const,
              covers: COVERS,
              given: [],
              when: [
                { do: "click" as const, ref: "Cell" },
                { do: "winGame" as const, ref: "Cell" },
              ],
              then: [],
              to: [],
              oracle: { name: "minesweeper.outcome", expect: "won" as const },
              provenance: "derived" as const,
            },
            {
              id: "b9",
              text: "Reset restores a playing board",
              tier: "core" as const,
              kind: "interaction" as const,
              covers: COVERS,
              given: [],
              when: [
                { do: "click" as const, ref: "Cell" },
                { do: "loseGame" as const, ref: "Cell" },
                { do: "reset" as const, ref: "Reset" },
              ],
              then: [],
              to: [],
              oracle: { name: "minesweeper.resetState" },
              provenance: "derived" as const,
            },
          ]
        : []),
      ...(STAGE === "3c1"
        ? [
            {
              id: "b7",
              text: "Opening a mine loses the game",
              tier: "core" as const,
              kind: "interaction" as const,
              covers: COVERS,
              given: [],
              when: [
                { do: "click" as const, ref: "Cell" },
                { do: "loseGame" as const, ref: "Cell" },
              ],
              then: [],
              to: [],
              oracle: { name: "minesweeper.outcome", expect: "lost" as const },
              provenance: "derived" as const,
            },
          ]
        : []),
      ...(STAGE === "3a"
        ? [
            {
              id: "b3",
              text: "Flags toggle and the mine counter stays correct",
              tier: "core" as const,
              kind: "interaction" as const,
              covers: COVERS,
              given: [],
              when: [
                { do: "click" as const, ref: "Cell" },
                { do: "flagMine" as const, ref: "Cell" },
              ],
              then: [
                {
                  op: "eq" as const,
                  left: { read: "text" as const, ref: "MineCount" },
                  right: { literal: "9", source: "user" as const },
                },
              ],
              to: [],
              oracle: { name: "minesweeper.flags" },
              provenance: "derived" as const,
            },
          ]
        : []),
    ],
    preserve: [],
    oracles: [],
  },
  binding: {
    specRev: 1,
    refs: {
      Cell: { locator: ".cell", cardinality: 81 },
      FlagCell: { locator: '.cell[data-row="8"][data-col="8"]', cardinality: 1 },
      MineCount: { locator: "#mine-count", cardinality: 1 },
      Timer: { locator: "#timer", cardinality: 1 },
      Reset: { locator: "#reset", cardinality: 1 },
    },
  },
};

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
  browserOk: boolean;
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

async function verifyStage1(root: string): Promise<{ ok: boolean; summary: string }> {
  const server = await serve(root);
  try {
    if (STAGE === "3c1") {
      const loseGame =
        `(() => { const p = (${PROBE_ADAPTER_EXPRESSION})(); const pair = (c) => Array.isArray(c) ? c : typeof c === 'string' ? c.split(/[,;:]/).map(Number) : c && typeof c === 'object' ? [c.row ?? c.r ?? c.y, c.col ?? c.c ?? c.x] : null; const mine = (p.mineCells || []).map(pair).filter(Boolean)[0]; const cell = document.querySelector('.cell[data-row=\"' + mine[0] + '\"][data-col=\"' + mine[1] + '\"]'); cell.click(); return 'lose'; })()`;
      const probeJson = `JSON.stringify((${PROBE_ADAPTER_EXPRESSION})())`;
      const result = await runBrowserCheck("build-stage3c1", root, {
        url: server.url,
        steps: [
          { action: "eval", value: "document.querySelectorAll('.cell').length", expectText: "81" },
          { action: "eval", value: "(() => { document.querySelector('.cell').click(); return 'click'; })()", expectText: "click" },
          { action: "eval", value: loseGame, expectText: "lose" },
          { action: "eval", value: probeJson },
          {
            action: "eval",
            value: "document.body.innerText.includes('__cieProbe') ? 'visible=true' : 'visible=false'",
            expectText: "visible=false",
          },
        ],
      });
      const data = result.steps[3]?.data;
      const probe = typeof data === "string" ? JSON.parse(data) : data;
      const oracle = runOracle("minesweeper.outcome", probe);
      return {
        ok: result.ok && result.consoleErrors.length === 0 && oracle.ok && probe?.status === "lost",
        summary: `${result.summary}\nOutcome oracle: ${JSON.stringify(oracle.result)}`,
      };
    }
    if (STAGE === "3c") {
      const probeJson = `JSON.stringify((${PROBE_ADAPTER_EXPRESSION})())`;
      const loseGame =
        `(() => { const p = (${PROBE_ADAPTER_EXPRESSION})(); const pair = (c) => Array.isArray(c) ? c : typeof c === 'string' ? c.split(/[,;:]/).map(Number) : c && typeof c === 'object' ? [c.row ?? c.r ?? c.y, c.col ?? c.c ?? c.x] : null; const mine = (p.mineCells || []).map(pair).filter(Boolean)[0]; const cell = document.querySelector('.cell[data-row=\"' + mine[0] + '\"][data-col=\"' + mine[1] + '\"]'); cell.click(); return 'lose'; })()`;
      const winGame =
        `(() => { const p = (${PROBE_ADAPTER_EXPRESSION})(); const pair = (c) => Array.isArray(c) ? c : typeof c === 'string' ? c.split(/[,;:]/).map(Number) : c && typeof c === 'object' ? [c.row ?? c.r ?? c.y, c.col ?? c.c ?? c.x] : null; const mines = new Set((p.mineCells || []).map(pair).filter(Boolean).map((c) => c[0] + ',' + c[1])); for (const cell of document.querySelectorAll('.cell')) { if (!mines.has(cell.dataset.row + ',' + cell.dataset.col)) cell.click(); } return 'win'; })()`;
      const result = await runBrowserCheck("build-stage3c", root, {
        url: server.url,
        steps: [
          { action: "eval", value: "document.querySelectorAll('.cell').length", expectText: "81" },
          { action: "eval", value: "(() => { document.querySelector('.cell').click(); return 'click'; })()", expectText: "click" },
          { action: "eval", value: loseGame, expectText: "lose" },
          { action: "eval", value: probeJson },
          { action: "eval", value: "(() => { document.querySelector('#reset').click(); return 'reset'; })()", expectText: "reset" },
          { action: "eval", value: probeJson },
          { action: "eval", value: "(() => { document.querySelector('.cell').click(); return 'click'; })()", expectText: "click" },
          { action: "eval", value: probeJson },
          { action: "eval", value: winGame, expectText: "win" },
          { action: "eval", value: probeJson },
          {
            action: "eval",
            value: "document.body.innerText.includes('__cieProbe') ? 'visible=true' : 'visible=false'",
            expectText: "visible=false",
          },
        ],
      });
      const parse = (index: number) => {
        const data = result.steps[index]?.data;
        return typeof data === "string" ? JSON.parse(data) : data;
      };
      const lostProbe = parse(3);
      const resetProbe = parse(5);
      const wonProbe = parse(9);
      const lostOracle = runOracle("minesweeper.outcome", lostProbe);
      const wonOracle = runOracle("minesweeper.outcome", wonProbe);
      const resetOk =
        resetProbe?.status === "playing" &&
        Array.isArray(resetProbe?.openedCells) &&
        resetProbe.openedCells.length === 0 &&
        Array.isArray(resetProbe?.flaggedCells) &&
        resetProbe.flaggedCells.length === 0 &&
        Number(resetProbe?.elapsedSeconds) === 0;
      return {
        ok:
          result.ok &&
          result.consoleErrors.length === 0 &&
          lostOracle.ok &&
          wonOracle.ok &&
          resetOk,
        summary: `${result.summary}\nLost: ${JSON.stringify(lostOracle.result)}\nReset: ${JSON.stringify(resetProbe)}\nWon: ${JSON.stringify(wonOracle.result)}`,
      };
    }
    if (STAGE === "3b") {
      const clickFirst =
        "(() => { const cell = document.querySelector('.cell'); cell.click(); return 'click'; })()";
      const probeJson = `JSON.stringify((${PROBE_ADAPTER_EXPRESSION})())`;
      const result = await runBrowserCheck("build-stage3b", root, {
        url: server.url,
        steps: [
          { action: "eval", value: "document.querySelectorAll('.cell').length", expectText: "81" },
          { action: "eval", value: clickFirst, expectText: "click" },
          {
            action: "eval",
            value: "new Promise((resolve) => setTimeout(() => resolve('WAITED'), 1200))",
            expectText: "WAITED",
          },
          { action: "eval", value: probeJson },
          {
            action: "eval",
            value:
              "(() => { const value = Number(document.querySelector('#timer').textContent.trim()); return value >= 1 ? 'timer=ok' : 'timer=bad'; })()",
            expectText: "timer=ok",
          },
          {
            action: "eval",
            value: "document.body.innerText.includes('__cieProbe') ? 'visible=true' : 'visible=false'",
            expectText: "visible=false",
          },
        ],
      });
      const payload = result.steps[3]?.data;
      const probe = typeof payload === "string" ? JSON.parse(payload) : payload;
      const oracle = runOracle("minesweeper.timer", probe);
      return {
        ok: result.ok && result.consoleErrors.length === 0 && oracle.ok,
        summary: `${result.summary}\nTimer oracle: ${JSON.stringify(oracle.result)}`,
      };
    }
    if (STAGE === "3a") {
      const clickFirst =
        "(() => { const cell = document.querySelector('.cell'); cell.click(); return 'click'; })()";
      const flagMine =
        `(() => { const p = (${PROBE_ADAPTER_EXPRESSION})(); const pair = (c) => Array.isArray(c) ? c : typeof c === 'string' ? c.split(/[,;:]/).map(Number) : c && typeof c === 'object' ? [c.row ?? c.r ?? c.y, c.col ?? c.c ?? c.x] : null; const mine = (p.mineCells || []).map(pair).filter(Boolean)[0]; const cell = document.querySelector('.cell[data-row=\"' + mine[0] + '\"][data-col=\"' + mine[1] + '\"]'); cell.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 })); return 'flag'; })()`;
      const probeJson = `JSON.stringify((${PROBE_ADAPTER_EXPRESSION})())`;
      const result = await runBrowserCheck("build-stage3a", root, {
        url: server.url,
        steps: [
          { action: "eval", value: "document.querySelectorAll('.cell').length", expectText: "81" },
          { action: "eval", value: clickFirst, expectText: "click" },
          { action: "eval", value: flagMine, expectText: "flag" },
          { action: "eval", value: probeJson },
          { action: "eval", value: "document.querySelector('#mine-count').textContent.trim()", expectText: "9" },
          { action: "eval", value: flagMine, expectText: "flag" },
          { action: "eval", value: probeJson },
          { action: "eval", value: "document.querySelector('#mine-count').textContent.trim()", expectText: "10" },
          {
            action: "eval",
            value: "document.body.innerText.includes('__cieProbe') ? 'visible=true' : 'visible=false'",
            expectText: "visible=false",
          },
        ],
      });
      const first = result.steps[3]?.data;
      const second = result.steps[6]?.data;
      const firstProbe = typeof first === "string" ? JSON.parse(first) : first;
      const secondProbe = typeof second === "string" ? JSON.parse(second) : second;
      const firstOracle = runOracle("minesweeper.flags", firstProbe);
      const secondOracle = runOracle("minesweeper.flags", secondProbe);
      return {
        ok:
          result.ok &&
          result.consoleErrors.length === 0 &&
          firstOracle.ok &&
          secondOracle.ok &&
          firstProbe?.flaggedCells?.length === 1 &&
          secondProbe?.flaggedCells?.length === 0,
        summary: `${result.summary}\nFlags oracle: ${JSON.stringify(firstOracle.result)} / ${JSON.stringify(secondOracle.result)}`,
      };
    }
    if (STAGE === "2b" || STAGE === "2c") {
      const secondClick = `(() => {
        const p = (${PROBE_ADAPTER_EXPRESSION})();
        const pair = (c) => Array.isArray(c) ? c : typeof c === "string" ? c.split(/[,;:]/).map(Number) : c && typeof c === "object" ? [c.row ?? c.r ?? c.y, c.col ?? c.c ?? c.x] : null;
        const mines = new Set(((p && p.mineCells) || []).map(pair).filter(Boolean).map((c) => c[0] + "," + c[1]));
        const opened = new Set(((p && p.openedCells) || []).map(pair).filter(Boolean).map((c) => c[0] + "," + c[1]));
        const cells = [...document.querySelectorAll(".cell")];
        for (const cell of cells) {
          const key = cell.dataset.row + "," + cell.dataset.col;
          if (mines.has(key) || opened.has(key)) continue;
          window.__cieClicked = [Number(cell.dataset.row), Number(cell.dataset.col)];
          cell.click();
          return "OK";
        }
        return "FAIL";
      })()`;
      const result = await runBrowserCheck("build-stage2b", root, {
        url: server.url,
        steps: [
          { action: "eval", value: "document.querySelectorAll('.cell').length", expectText: "81" },
          { action: "click", selector: ".cell" },
          {
            action: "eval",
            value:
              `JSON.stringify((${PROBE_ADAPTER_EXPRESSION})())`,
          },
          { action: "eval", value: secondClick, expectText: "OK" },
          {
            action: "eval",
            value:
              `JSON.stringify((${PROBE_ADAPTER_EXPRESSION})())`,
          },
          {
            action: "eval",
            value: "document.body.innerText.includes('__cieProbe') ? 'visible=true' : 'visible=false'",
            expectText: "visible=false",
          },
        ],
      });
      const first = result.steps[2]?.data;
      const second = result.steps[4]?.data;
      const firstProbe = typeof first === "string" ? JSON.parse(first) : first;
      const secondProbe = typeof second === "string" ? JSON.parse(second) : second;
      const oracle = runOracle("minesweeper.floodFill", firstProbe);
      const repeat = runOracle("minesweeper.secondOpen", secondProbe);
      return {
        ok: result.ok && result.consoleErrors.length === 0 && oracle.ok && repeat.ok,
        summary: `${result.summary}\nOracle: ${JSON.stringify(oracle.result)}\nRepeat: ${JSON.stringify(repeat.result)}`,
      };
    }
    const result = await runBrowserCheck("build-stage1", root, {
      url: server.url,
      steps: [
        { action: "eval", value: "document.querySelectorAll('.cell').length", expectText: "81" },
        {
          action: "eval",
          value:
            "(() => { const raw = window.__cieProbe; const p = typeof raw === 'function' ? raw() : raw; const ok = p && p.width === 9 && p.height === 9 && Array.isArray(p.mineCells) && p.mineCells.length === 0 && Array.isArray(p.openedCells) && p.openedCells.length === 0; return ok ? 'probe=ok' : 'probe=bad'; })()",
          expectText: "probe=ok",
        },
        ...(HAS_MINES
          ? [
              { action: "click" as const, selector: ".cell" },
              {
                action: "eval" as const,
                value:
                  `(() => { const raw = window.__cieProbe; const p = typeof raw === 'function' ? raw() : raw; const key = (c) => c[0] + ',' + c[1]; const mines = new Set((p.mineCells || []).map(key)); const opened = Array.isArray(p.openedCells) ? p.openedCells.length : 0; const openedOk = ${STAGE === "2a" ? "opened === 1" : "opened >= 1"}; const safe = p && p.mineCells.length === 10 && openedOk && !p.openedCells.some((c) => mines.has(key(c))); return safe ? 'stage2=ok' : 'stage2:bad'; })()`.replace("stage2:bad", "stage2=bad"),
                expectText: "stage2=ok",
              },
            ]
          : []),
        {
          action: "eval",
          value: "document.body.innerText.includes('__cieProbe') ? 'visible=true' : 'visible=false'",
          expectText: "visible=false",
        },
      ],
    });
    return { ok: result.ok && result.consoleErrors.length === 0, summary: result.summary };
  } finally {
    await server.close();
  }
}

async function runOnce(run: number): Promise<RunResult> {
  const root = path.join(BASE, `run-${run}`);
  await rm(root, { recursive: true, force: true });
  await cp(TEMPLATE, root, { recursive: true });
  await mkdir(path.join(root, ".cie", "agent"), { recursive: true });
  await writeFile(path.join(root, ".cie", "agent", "spec.json"), JSON.stringify(SPEC, null, 2));
  await exec("git", ["init", "-q"], { cwd: root });
  await exec("git", ["add", "-A"], { cwd: root });
  await exec(
    "git",
    ["-c", "user.name=B.A.D Shadow", "-c", "user.email=shadow@local", "commit", "-qm", "chore: stage 1 fixture"],
    { cwd: root },
  );
  const analysis = await postJson(`${API}/api/analyze`, { path: root });
  if (!analysis?.id) throw new Error("analyze returned no project id");
  if (STAGE === "1" || STAGE === "2a" || STAGE === "2b" || STAGE === "2c" || STAGE === "3a" || STAGE === "3b" || STAGE === "3c" || STAGE === "3c1") {
    const at = new Date().toISOString();
    const queue = {
      version: 1,
      projectId: analysis.id,
      goal: GOAL,
      status: "idle",
      createdAt: at,
      updatedAt: at,
      notesPath: ".cie/agent/context.md",
      planPath: ".cie/agent/TASKS.md",
      contextPath: ".cie/agent/context.md",
      digestPath: ".cie/agent/context-digest.md",
      spec: SPEC.spec,
      specBinding: SPEC.binding,
      tasks: [
        {
          id: "task-1",
          title:
            STAGE === "1"
              ? "Build the board skeleton"
              : STAGE === "2a"
                ? "Add mines and a safe first click"
                : STAGE === "2b"
                  ? "Add opening and flood fill"
                  : STAGE === "3a"
              ? "Add flags and the mine counter"
              : STAGE === "3b"
                ? "Add the Minesweeper timer"
                : STAGE === "3c"
                  ? "Add win/loss and reset"
                  : STAGE === "3c1"
                    ? "Add the loss state"
                    : "Preserve Minesweeper stage 1 + 2a + 2b",
          detail:
            STAGE === "1" || STAGE === "2a" || STAGE === "2b"
              ? GOAL
              : STAGE === "3a"
              ? "Add right-click flag toggling, keep flags off opened cells, and update #mine-count to 10 minus flags. Preserve 81 cells, mines, safe first click, flood fill and neighbor numbers. Probe must expose flaggedCells and remainingMines."
              : STAGE === "3b"
                ? "Start a timer on the first click, show seconds in #timer and expose started/elapsedSeconds in the probe. Preserve board, mines, safe first click, flood fill, numbers and flags."
                : STAGE === "3c"
                  ? "Set status lost when a mine is opened, won when every safe cell is opened, and make #reset restore playing with empty opened/flagged cells and timer 0. Preserve board, mines, safe first click, flood fill, numbers, flags and timer."
                  : STAGE === "3c1"
                    ? "Set status lost when a mine is opened and expose status in the probe. Preserve the stage 3b board and timer."
                    : "This is a preserve/regression stage. Do not add features. Run the existing deterministic verification and finish. Acceptance is fixed: all existing spec behaviors pass and the visible game is unchanged.",
          acceptance:
            STAGE === "1" || STAGE === "2a" || STAGE === "2b"
              ? GOAL
              : STAGE === "3a"
              ? "Right-click toggles a flag; #mine-count shows 10 - flags; flags never overlap opened cells; stage 2b behavior is unchanged; spec coverage passes."
              : STAGE === "3b"
                ? "The timer starts on the first click, #timer advances, the probe exposes started/elapsedSeconds, and stage 3a behavior is unchanged."
                : STAGE === "3c"
                  ? "Mine click gives lost, all-safe-cell clear gives won, reset restores playing with empty opened/flags and timer 0, and stage 3b behavior is unchanged."
                  : STAGE === "3c1"
                    ? "Mine click gives status lost, exactly 10 mines remain, mine cells are visible, and stage 3b behavior is unchanged. Do not reduce MINE_COUNT."
                    : "All existing spec behaviors pass. 81 cells, 10 mines, safe first click, flood fill and neighbor numbers are unchanged. No new feature is required.",
          status: "pending",
          effort: EFFORT,
          role: "main",
          action: "update",
          surface: "ui",
          readOnly: false,
          verificationOnly: false,
          microEdit: false,
          buildSession: true,
          preserveStage: STAGE === "2c",
          ...(STAGE === "2b" ? { stagePatch: "minesweeper-core" } : {}),
          ...(STAGE === "3c1" ? { stagePatch: "minesweeper-loss" } : {}),
          ...(STAGE === "3c1"
            ? {
                changeContract: {
                  files: ["index.html", "app.js"],
                  frozenSymbols: ["placeMines", "MINE_COUNT"],
                  maxAddedLines: 60,
                  maxDeletedLines: 10,
                  maxFiles: 2,
                  allowNewFiles: false,
                  allowedTouchPoints: ["openCell", "render", "buildBoard", "__cieProbe"],
                },
              }
            : {}),
          checklist: [
            {
              id: "task-1",
              title:
                STAGE === "1" || STAGE === "2a" || STAGE === "2b"
                  ? GOAL
                  : STAGE === "3a"
                  ? "Flags and mine counter"
                  : STAGE === "3b"
                    ? "Timer"
                    : STAGE === "3c"
                      ? "Win/loss and reset"
                      : "Preserve stage 1 + 2a + 2b",
              acceptance:
                STAGE === "1" || STAGE === "2a" || STAGE === "2b"
                  ? GOAL
                  : STAGE === "3a"
                  ? "Right-click flags toggle, the counter shows 10 - flags, and stage 2b behavior is preserved."
                  : STAGE === "3b"
                    ? "The timer starts on the first click and #timer advances while stage 3a behavior is preserved."
                    : STAGE === "3c"
                      ? "Mine click gives lost, all safe cells gives won, reset restores playing with empty state, and stage 3b behavior is preserved."
                      : "All existing spec behaviors pass and no visible behavior changes.",
            },
          ],
          stepBudget: 24,
          dependsOn: [],
          attempts: 0,
          changedFiles: [],
          commands: [],
          tokenBudget: 160000,
          costBudgetUsd: 0.12,
          createdAt: at,
          updatedAt: at,
        },
      ],
    };
    await writeFile(path.join(root, ".cie", "agent", "tasks.json"), JSON.stringify(queue, null, 2));
  }
  const base = {
    instruction: GOAL,
    workspaceMode: "build",
    language: "tr",
    maxTasks: 3,
    maxMinutes: 8,
    allowWrite: true,
    allowCommands: true,
    ...(process.env.SHADOW_SPEC_DEFAULT === "1" ? {} : { specVerify: true }),
  };
  let text = await postStream(`${API}/api/projects/${analysis.id}/ai/loop/stream`, base);
  let events = parseEvents(text);
  const clarify = events.find((event) => event.type === "clarify");
  if (clarify) {
    const options = Array.isArray(clarify.request?.options) ? clarify.request.options : [];
    const chosen =
      options.find((option: { instructionSuffix?: string }) =>
        /9x9|array|row.*col|seed/i.test(option.instructionSuffix ?? ""),
      ) ?? options[0];
    const suffix = typeof chosen?.instructionSuffix === "string" ? ` ${chosen.instructionSuffix}` : "";
    text = await postStream(`${API}/api/projects/${analysis.id}/ai/loop/stream`, {
      ...base,
      instruction: `${GOAL}${suffix}`,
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
  const status = task?.status ?? (done ? "unknown" : "error");
  const finished = done?.stoppedReason === "finished" && status === "done";
  let verified = await verifyStage1(root).catch((checkError) => ({
    ok: false,
    summary: checkError instanceof Error ? checkError.message : String(checkError),
  }));
  if (!verified.ok) {
    const retried = await verifyStage1(root).catch((checkError) => ({
      ok: false,
      summary: checkError instanceof Error ? checkError.message : String(checkError),
    }));
    if (retried.ok) verified = retried;
  }
  const correct = finished && verified.ok;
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
    browserOk: verified.ok,
    correct,
    falsePass: finished && !verified.ok,
    falseFail: !finished && verified.ok,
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
        `run ${run}/${RUNS}: ${result.status} · ${result.tokens} tokens · stage1 ${result.browserOk} · checklist ${result.checklist.length} · steps ${result.steps.join(",")}`,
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
        browserOk: false,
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
