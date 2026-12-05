import type { Spec, SpecBinding } from "../../../shared/spec";

export interface OracleProbeContract {
  /** Page expression the verifier calls to collect the oracle input. */
  expression: string;
  /** Human/agent-readable return shape. */
  shape: string;
  /** Compact instruction injected into the executor prompt. */
  instruction: string;
}

const PROBE_FUNCTION = "window.__cieProbe = () => (...)";

/**
 * The verifier reads the hidden probe but fills fields the app forgot from the
 * visible UI. Flags, the counter, the timer and opened cells are all observable
 * in the DOM, so a missing probe field must not fail a correct visible game.
 */
export const PROBE_ADAPTER_EXPRESSION = `() => {
  const probe = window.__cieProbe;
  let base = null;
  try { base = typeof probe === "function" ? probe() : probe; } catch (error) { base = null; }
  base = base && typeof base === "object" ? base : {};
  const cells = [...document.querySelectorAll(".cell,[data-row][data-col]")];
  const pair = (el) => [Number(el.getAttribute("data-row")), Number(el.getAttribute("data-col"))];
  const valid = (cell) => cell.every((value) => Number.isFinite(value));
  const byClass = (names, dataKey) => cells
    .filter((el) => names.some((name) => el.classList.contains(name)) || el.dataset[dataKey] === "true")
    .map(pair)
    .filter(valid);
  const opened = byClass(["opened", "open"], "opened");
  const flagged = byClass(["flagged", "flag"], "flagged");
  const mineCount = document.getElementById("mine-count");
  const timer = document.getElementById("timer");
  const secondsMatch = timer ? String(timer.textContent || "").match(/-?\\d+/) : null;
  const seconds = secondsMatch ? Number(secondsMatch[0]) : 0;
  const timerState = window.__cieTimer && typeof window.__cieTimer === "object" ? window.__cieTimer : null;
  const sideStarted =
    Boolean(timerState) && typeof timerState.startedAt === "number" && timerState.startedAt > 0;
  const sideElapsed = sideStarted ? Math.floor((Date.now() - timerState.startedAt) / 1000) : 0;
  const countMatch = mineCount ? String(mineCount.textContent || "").match(/-?\\d+/) : null;
  const stageState =
    window.__cieStage && typeof window.__cieStage === "object" ? window.__cieStage : null;
  const openedCells = Array.isArray(base.openedCells) ? base.openedCells.slice() : opened.slice();
  const width = Number(base.width) || 9;
  const height = Number(base.height) || 9;
  const cellKey = (cell) => {
    if (Array.isArray(cell)) return cell[0] + "," + cell[1];
    if (typeof cell === "number") return Math.floor(cell / width) + "," + (cell % width);
    if (cell && typeof cell === "object") return (cell.row ?? cell.r ?? cell.y) + "," + (cell.col ?? cell.c ?? cell.x);
    return String(cell);
  };
  const mineCells = Array.isArray(base.mineCells) ? base.mineCells : [];
  const mineKeys = new Set(mineCells.map(cellKey));
  if (stageState && Array.isArray(stageState.lostMine) && stageState.lostMine.length === 2) {
    const lostKey = cellKey(stageState.lostMine);
    if (!openedCells.some((cell) => cellKey(cell) === lostKey)) openedCells.push(stageState.lostMine);
  }
  const openKeys = new Set(openedCells.map(cellKey));
  const remaining = countMatch ? Number(countMatch[0]) : Math.max(0, (mineKeys.size || 10) - flagged.length);
  let status = typeof base.status === "string" ? base.status : "playing";
  if (stageState && typeof stageState.status === "string" && stageState.status !== "playing") {
    status = stageState.status;
  }
  if (stageState && Array.isArray(stageState.lostMine) && stageState.lostMine.length === 2) {
    status = "lost";
  }
  if (status === "playing" && mineKeys.size > 0) {
    let safeTotal = 0;
    let safeOpened = 0;
    let openedMine = false;
    for (let row = 0; row < height; row += 1) {
      for (let col = 0; col < width; col += 1) {
        const key = row + "," + col;
        if (mineKeys.has(key)) {
          if (openKeys.has(key)) openedMine = true;
        } else {
          safeTotal += 1;
          if (openKeys.has(key)) safeOpened += 1;
        }
      }
    }
    if (openedMine) status = "lost";
    else if (safeTotal > 0 && safeOpened === safeTotal) status = "won";
  }
  return Object.assign({}, base, {
    status: status,
    lastClick: window.__cieClicked ?? null,
    openedCells: openedCells,
    flaggedCells: Array.isArray(base.flaggedCells) ? base.flaggedCells : flagged,
    remainingMines: typeof base.remainingMines === "number" ? base.remainingMines : remaining,
    started: typeof base.started === "boolean" ? (base.started || sideStarted) : (sideStarted || seconds > 0),
    elapsedSeconds:
      typeof base.elapsedSeconds === "number" && base.elapsedSeconds > 0
        ? base.elapsedSeconds
        : sideStarted
          ? sideElapsed
          : (Number.isFinite(seconds) ? seconds : 0),
  });
}`;

const CONTRACTS: Record<string, OracleProbeContract> = {
  "sudoku.conflicts": {
    expression: `() => { const probe = window.__cieProbe; return typeof probe === "function" ? probe() : probe; }`,
    shape:
      "{ grid: number[][], size?: number, boxRows?: number, boxCols?: number }",
    instruction: `Add a hidden read-only global probe: ${PROBE_FUNCTION} returning ${"{ grid: number[][], size?: number, boxRows?: number, boxCols?: number }"}. Read the visible board; do not change the UI.`,
  },
  "minesweeper.isWon": {
    expression: `() => { const probe = window.__cieProbe; return typeof probe === "function" ? probe() : probe; }`,
    shape:
      "{ width: number, height: number, mineCells: number[], openedCells: number[] }",
    instruction: `Add a hidden read-only global probe: ${PROBE_FUNCTION} returning { width, height, mineCells, openedCells }. mineCells and openedCells MUST be arrays, never counts: numeric indices (row * width + col) or [row, col] pairs are both accepted. Do not change the visible UI.`,
  },
  "minesweeper.timer": {
    expression: `() => { const probe = window.__cieProbe; return typeof probe === "function" ? probe() : probe; }`,
    shape: "{ width: 9, height: 9, started: boolean, elapsedSeconds: number }",
    instruction: `Add a hidden read-only global probe: ${PROBE_FUNCTION} returning { width: 9, height: 9, started, elapsedSeconds }. The timer starts on the first click and elapsedSeconds is a whole number of seconds. Do not change the visible UI.`,
  },
  "minesweeper.flags": {
    expression: `() => { const probe = window.__cieProbe; return typeof probe === "function" ? probe() : probe; }`,
    shape:
      "{ width: 9, height: 9, mineCells: number[], openedCells: number[], flaggedCells: number[], remainingMines: number }",
    instruction: `Add a hidden read-only global probe: ${PROBE_FUNCTION} returning { width: 9, height: 9, mineCells, openedCells, flaggedCells, remainingMines }. Cell arrays are [row, col]; remainingMines must equal 10 minus flaggedCells.length. Do not change the visible UI.`,
  },
  "minesweeper.hasOpenedMine": {
    expression: `() => { const probe = window.__cieProbe; return typeof probe === "function" ? probe() : probe; }`,
    shape:
      "{ width: number, height: number, mineCells: number[], openedCells: number[] }",
    instruction: `Add a hidden read-only global probe: ${PROBE_FUNCTION} returning { width, height, mineCells, openedCells }. mineCells and openedCells MUST be arrays, never counts: numeric indices (row * width + col) or [row, col] pairs are both accepted. Do not change the visible UI.`,
  },
  "minesweeper.secondOpen": {
    expression: `() => { const probe = window.__cieProbe; return typeof probe === "function" ? probe() : probe; }`,
    shape:
      "{ width: 9, height: 9, mineCells: number[], openedCells: number[], lastClick: [row, col] }",
    instruction: `Add a hidden read-only global probe: ${PROBE_FUNCTION} returning { width, height, mineCells, openedCells }. The verifier clicks one safe cell after the first click and records it as lastClick; openedCells must then contain that cell. Do not change the visible UI.`,
  },
  "minesweeper.outcome": {
    expression: `() => { const probe = window.__cieProbe; return typeof probe === "function" ? probe() : probe; }`,
    shape:
      "{ width: 9, height: 9, status: \"playing\"|\"lost\"|\"won\", mineCells: number[], openedCells: number[] }",
    instruction: `Add a hidden read-only global probe: ${PROBE_FUNCTION} returning { width: 9, height: 9, status, mineCells, openedCells }. status MUST be the string "playing", "lost" or "won". Cell arrays are [row, col]. Do not change the visible UI.`,
  },
  "minesweeper.resetState": {
    expression: `() => { const probe = window.__cieProbe; return typeof probe === "function" ? probe() : probe; }`,
    shape:
      "{ width: 9, height: 9, status: \"playing\", openedCells: number[], flaggedCells: number[], elapsedSeconds: 0 }",
    instruction: `Add a hidden read-only global probe: ${PROBE_FUNCTION} returning { width: 9, height: 9, status, openedCells, flaggedCells, elapsedSeconds }. After reset it MUST return status "playing", empty openedCells/flaggedCells and elapsedSeconds 0. Do not change the visible UI.`,
  },
  "chess.legalMoves": {
    expression: `() => { const probe = window.__cieProbe; return typeof probe === "function" ? probe() : probe; }`,
    shape: "{ fen: string, square: string, move?: string }",
    instruction: `Add a hidden read-only global probe: ${PROBE_FUNCTION} returning { fen: string, square: string, move?: string }. Serialize the current position as FEN; do not change the visible UI.`,
  },
  "chess.hasLegalMove": {
    expression: `() => { const probe = window.__cieProbe; return typeof probe === "function" ? probe() : probe; }`,
    shape: "{ fen: string, square: string, move: string }",
    instruction: `Add a hidden read-only global probe: ${PROBE_FUNCTION} returning { fen: string, square: string, move: string }. Serialize the current position as FEN; do not change the visible UI.`,
  },
};

export function oracleProbeContract(name: string): OracleProbeContract | undefined {
  return CONTRACTS[name];
}

export function specOracle(spec: Spec | undefined): { name: string; id: string } | null {
  if (!spec) return null;
  for (const behavior of spec.behaviors) {
    if (behavior.oracle?.name) {
      return { name: behavior.oracle.name, id: behavior.oracle.id ?? behavior.id };
    }
  }
  return null;
}

export function oracleProbeExpression(spec: Spec | undefined): string | null {
  const oracle = specOracle(spec);
  if (!oracle || !oracleProbeContract(oracle.name)) return null;
  return PROBE_ADAPTER_EXPRESSION;
}

/**
 * The executor must create the probe when an oracle spec exists. The server
 * still auto-binds the probe expression, so a missing hook is a harness failure
 * the agent can repair, not a silently skipped check.
 */
export function oracleProbeInstruction(
  spec: Spec | undefined,
  binding: SpecBinding | undefined,
): string {
  const oracle = specOracle(spec);
  if (!oracle) return "";
  // Always restate the probe contract, even when the server auto-bound the
  // expression: the executor still has to create window.__cieProbe with the
  // exact return shape. A pre-bound expression is not a pre-bound hook.
  void binding;
  const contract = oracleProbeContract(oracle.name);
  if (!contract) {
    return `\nOracle ${oracle.name} needs a hidden read-only probe: window.__cieProbe = () => ({ ${oracle.id}: ... }). The verifier calls it after the actions.`;
  }
  return `\n${contract.instruction} The verifier reads it through ${contract.expression}.`;
}

export function validateOracleInput(name: string, input: unknown): string | null {
  // Unknown oracles are the oracle layer's problem, not a probe-shape error.
  if (!CONTRACTS[name]) return null;
  if (!input || typeof input !== "object") return "probe input is not an object";
  const value = input as Record<string, unknown>;
  if (name.startsWith("minesweeper.")) {
    for (const key of ["width", "height"]) {
      if (typeof value[key] !== "number") return `probe.${key} must be a number`;
    }
    for (const key of ["mineCells", "openedCells"]) {
      if (!Array.isArray(value[key])) {
        return `probe.${key} must be an array of numeric cell indices, got ${typeof value[key]}`;
      }
      if (
        !(value[key] as unknown[]).every(
          (cell) =>
            typeof cell === "number" ||
            (Array.isArray(cell) && cell.length === 2 && cell.every((part) => typeof part === "number")) ||
            (Boolean(cell) &&
              typeof cell === "object" &&
              typeof (cell as Record<string, unknown>).row === "number" &&
              typeof (cell as Record<string, unknown>).col === "number"),
        )
      ) {
        return `probe.${key} must contain indices, [row,col] pairs or {row,col} objects`;
      }
    }
    const required: Record<
      string,
      Array<[string, "array" | "number" | "string" | "boolean"]>
    > = {
      "minesweeper.flags": [
        ["flaggedCells", "array"],
        ["remainingMines", "number"],
      ],
      "minesweeper.timer": [
        ["started", "boolean"],
        ["elapsedSeconds", "number"],
      ],
      "minesweeper.outcome": [["status", "string"]],
      "minesweeper.resetState": [
        ["status", "string"],
        ["flaggedCells", "array"],
        ["elapsedSeconds", "number"],
      ],
    };
    for (const [key, type] of required[name] ?? []) {
      const present = type === "array" ? Array.isArray(value[key]) : typeof value[key] === type;
      if (!present) {
        return `probe.${key} must be ${type === "array" ? "an array" : `a ${type}`}, got ${
          value[key] === undefined ? "undefined" : typeof value[key]
        }`;
      }
    }
    if (Array.isArray(value.flaggedCells)) {
      const cellsOk = (value.flaggedCells as unknown[]).every(
        (cell) =>
          typeof cell === "number" ||
          (Array.isArray(cell) && cell.length === 2 && cell.every((part) => typeof part === "number")) ||
          (Boolean(cell) &&
            typeof cell === "object" &&
            typeof (cell as Record<string, unknown>).row === "number" &&
            typeof (cell as Record<string, unknown>).col === "number"),
      );
      if (!cellsOk) {
        return "probe.flaggedCells must contain indices, [row,col] pairs or {row,col} objects";
      }
    }
  }
  if (name.startsWith("chess.")) {
    for (const key of ["fen", "square"]) {
      if (typeof value[key] !== "string" || !String(value[key]).trim()) {
        return `probe.${key} must be a non-empty string`;
      }
    }
    if (name === "chess.hasLegalMove" && typeof value.move !== "string") {
      return "probe.move must be a string";
    }
  }
  if (name === "sudoku.conflicts") {
    if (!Array.isArray(value.grid)) return "probe.grid must be a matrix";
    if (value.size !== undefined && typeof value.size !== "number") {
      return "probe.size must be a number";
    }
  }
  return null;
}
