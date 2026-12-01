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
  if (!oracle) return null;
  return oracleProbeContract(oracle.name)?.expression ?? `() => { const probe = window.__cieProbe; return typeof probe === "function" ? probe() : probe; }`;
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
