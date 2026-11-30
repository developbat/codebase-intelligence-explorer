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
    const result = sudokuConflicts(record.grid as Parameters<typeof sudokuConflicts>[0]);
    return { name, version: definition.version, ok: result.valid, result };
  }
  if (name === "minesweeper.isWon") {
    const result = minesweeperIsWon(record as unknown as Parameters<typeof minesweeperIsWon>[0]);
    return { name, version: definition.version, ok: result.won, result };
  }
  const result = chessLegalMoves(String(record.fen ?? ""), String(record.square ?? ""));
  return { name, version: definition.version, ok: true, result };
}
