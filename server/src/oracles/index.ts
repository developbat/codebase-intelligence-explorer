import { chessLegalMoves } from "./chess";
import { minesweeperIsWon } from "./minesweeper";
import { sudokuConflicts } from "./sudoku";

export const ORACLE_SDK_VERSION = 1;

export interface OracleDefinition {
  name: string;
  version: number;
  description: string;
}

export const ORACLES: OracleDefinition[] = [
  {
    name: "sudoku.conflicts",
    version: 1,
    description: "Validate a 9x9 grid and list duplicate row/column/box cells.",
  },
  {
    name: "minesweeper.isWon",
    version: 1,
    description: "Decide won/lost from mine and opened cell indices.",
  },
  {
    name: "chess.legalMoves",
    version: 1,
    description: "List legal moves for one square from a FEN position.",
  },
  {
    name: "minesweeper.hasOpenedMine",
    version: 1,
    description: "Fail when any opened cell contains a mine.",
  },
  {
    name: "chess.hasLegalMove",
    version: 1,
    description: "Check that one move is legal for a square in a FEN position.",
  },
  {
    name: "minesweeper.probeShape",
    version: 1,
    description: "Validate a stage-1 Minesweeper probe: 9x9 board and cell arrays.",
  },
  {
    name: "minesweeper.safeFirstClick",
    version: 1,
    description: "Validate 10 mines, an opened cell and no opened mine after the first click.",
  },
];

export interface OracleRun {
  name: string;
  version: number;
  ok: boolean;
  result: unknown;
}

/**
 * Node-side oracles are deterministic, dependency-free domain checks. They run
 * outside the browser so a page cannot satisfy an assertion by reimplementing
 * the same buggy rule the test is meant to catch.
 */
export function runOracle(name: string, input: unknown): OracleRun {
  const definition = ORACLES.find((oracle) => oracle.name === name);
  if (!definition) throw new Error(`unknown oracle: ${name}`);
  if (!input || typeof input !== "object") throw new Error(`${name} input must be an object`);
  const record = input as Record<string, unknown>;
  if (name === "sudoku.conflicts") {
    const result = sudokuConflicts(record as unknown as Parameters<typeof sudokuConflicts>[0]);
    return { name, version: definition.version, ok: result.valid, result };
  }
  if (name === "minesweeper.isWon") {
    const result = minesweeperIsWon(record as unknown as Parameters<typeof minesweeperIsWon>[0]);
    return { name, version: definition.version, ok: result.won, result };
  }
  if (name === "minesweeper.hasOpenedMine") {
    const result = minesweeperIsWon(record as unknown as Parameters<typeof minesweeperIsWon>[0]);
    return { name, version: definition.version, ok: !result.openedMine, result };
  }
  if (name === "minesweeper.probeShape") {
    const result = minesweeperIsWon(record as unknown as Parameters<typeof minesweeperIsWon>[0]);
    return {
      name,
      version: definition.version,
      ok: record.width === 9 && record.height === 9 && result.totalSafe >= 0,
      result: { width: record.width, height: record.height, ...result },
    };
  }
  if (name === "minesweeper.safeFirstClick") {
    const result = minesweeperIsWon(record as unknown as Parameters<typeof minesweeperIsWon>[0]);
    const mines = Array.isArray(record.mineCells) ? record.mineCells.length : 0;
    const opened = Array.isArray(record.openedCells) ? record.openedCells.length : 0;
    return {
      name,
      version: definition.version,
      ok:
        record.width === 9 &&
        record.height === 9 &&
        mines === 10 &&
        opened > 0 &&
        !result.openedMine,
      result: {
        width: record.width,
        height: record.height,
        mines,
        opened,
        ...result,
      },
    };
  }
  const result = chessLegalMoves(String(record.fen ?? ""), String(record.square ?? ""));
  if (name === "chess.hasLegalMove") {
    const move = String(record.move ?? "");
    return {
      name,
      version: definition.version,
      ok: result.moves.includes(move),
      result: { ...result, move },
    };
  }
  return { name, version: definition.version, ok: true, result };
}
