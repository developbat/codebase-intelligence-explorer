import { chessLegalMoves } from "./chess";
import { minesweeperIsWon } from "./minesweeper";
import { sudokuConflicts } from "./sudoku";
import { cellPair } from "./cells";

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
    name: "minesweeper.secondOpen",
    version: 1,
    description: "Fail when a click after the first does not open a safe cell.",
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
  {
    name: "minesweeper.floodFill",
    version: 1,
    description: "Validate neighbor numbers and flood-fill closure in opened cells.",
  },
  {
    name: "minesweeper.resetState",
    version: 1,
    description: "Validate a fresh playing board after reset.",
  },
  {
    name: "minesweeper.outcome",
    version: 1,
    description: "Validate playing/won/lost state against opened cells.",
  },
  {
    name: "minesweeper.timer",
    version: 1,
    description: "Validate that the timer started and elapsed at least one second.",
  },
  {
    name: "minesweeper.flags",
    version: 1,
    description: "Validate flag/opened disjointness and the remaining-mine counter.",
  },
];

function floodFillCheck(input: Record<string, unknown>): {
  ok: boolean;
  result: Record<string, unknown>;
} {
  const width = Number(input.width);
  const height = Number(input.height);
  const pair = (cell: unknown) => cellPair(cell);
  const mineCells = (Array.isArray(input.mineCells) ? input.mineCells : [])
    .map(pair)
    .filter((cell): cell is [number, number] => cell !== null);
  const openedCells = (Array.isArray(input.openedCells) ? input.openedCells : [])
    .map(pair)
    .filter((cell): cell is [number, number] => cell !== null);
  const adjacent = Array.isArray(input.adjacent) ? input.adjacent : [];
  const mines = new Set(mineCells.map((cell) => cell[0] * width + cell[1]));
  const opened = new Set(openedCells.map((cell) => cell[0] * width + cell[1]));
  const openedMine = [...opened].some((cell) => mines.has(cell));
  const countNeighbors = (row: number, col: number): number => {
    let count = 0;
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if (dr === 0 && dc === 0) continue;
        const r = row + dr;
        const c = col + dc;
        if (r < 0 || c < 0 || r >= height || c >= width) continue;
        if (mines.has(r * width + c)) count += 1;
      }
    }
    return count;
  };
  let numbersOk = true;
  let zeroOpened = 0;
  let closureOk = true;
  for (const [row, col] of openedCells) {
    if (mines.has(row * width + col)) continue;
    const expected = countNeighbors(row, col);
    const actual = Number(adjacent?.[row]?.[col]);
    if (actual !== expected) numbersOk = false;
    if (expected === 0) {
      zeroOpened += 1;
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          if (dr === 0 && dc === 0) continue;
          const r = row + dr;
          const c = col + dc;
          if (r < 0 || c < 0 || r >= height || c >= width) continue;
          if (!opened.has(r * width + c)) closureOk = false;
        }
      }
    }
  }
  return {
    ok:
      width === 9 &&
      height === 9 &&
      mineCells.length === 10 &&
      openedCells.length > 1 &&
      !openedMine &&
      numbersOk &&
      closureOk &&
      zeroOpened > 0,
    result: {
      width,
      height,
      mines: mineCells.length,
      opened: openedCells.length,
      openedMine,
      numbersOk,
      closureOk,
      zeroOpened,
    },
  };
}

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
  if (name === "minesweeper.secondOpen") {
    const last = cellPair(record.lastClick);
    const opened = (Array.isArray(record.openedCells) ? record.openedCells : [])
      .map(cellPair)
      .filter((cell): cell is [number, number] => cell !== null);
    const mines = (Array.isArray(record.mineCells) ? record.mineCells : [])
      .map(cellPair)
      .filter((cell): cell is [number, number] => cell !== null);
    const mineKeys = new Set(mines.map((cell) => cell[0] + "," + cell[1]));
    const lastKey = last ? last[0] + "," + last[1] : "";
    const openedLast = opened.some((cell) => cell[0] + "," + cell[1] === lastKey);
    return {
      name,
      version: definition.version,
      ok: Boolean(last) && !mineKeys.has(lastKey) && openedLast,
      result: { last, openedLast, opened: opened.length },
    };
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
  if (name === "minesweeper.resetState") {
    return {
      name,
      version: definition.version,
      ok:
        record.width === 9 &&
        record.height === 9 &&
        record.status === "playing" &&
        Array.isArray(record.openedCells) &&
        record.openedCells.length === 0 &&
        Array.isArray(record.flaggedCells) &&
        record.flaggedCells.length === 0 &&
        Number(record.elapsedSeconds) === 0,
      result: {
        width: record.width,
        height: record.height,
        status: record.status,
        opened: Array.isArray(record.openedCells) ? record.openedCells.length : -1,
        flags: Array.isArray(record.flaggedCells) ? record.flaggedCells.length : -1,
        elapsedSeconds: Number(record.elapsedSeconds),
      },
    };
  }
  if (name === "minesweeper.outcome") {
    const width = Number(record.width);
    const height = Number(record.height);
    const status = String(record.status ?? "");
    const valid = (cell: unknown): cell is [number, number] => cellPair(cell) !== null;
    const mineCells = (Array.isArray(record.mineCells) ? record.mineCells : [])
      .map(cellPair)
      .filter(valid);
    const openedCells = (Array.isArray(record.openedCells) ? record.openedCells : [])
      .map(cellPair)
      .filter(valid);
    const mines = new Set(mineCells.map((cell) => cell[0] * width + cell[1]));
    const opened = new Set(openedCells.map((cell) => cell[0] * width + cell[1]));
    const openedMine = [...opened].some((cell) => mines.has(cell));
    const totalSafe = width * height - mines.size;
    const openedSafe = [...opened].filter((cell) => !mines.has(cell)).length;
    const allSafeOpened = openedSafe === totalSafe;
    const ok =
      width === 9 &&
      height === 9 &&
      mineCells.length === 10 &&
      ["playing", "won", "lost"].includes(status) &&
      ((status === "lost" && openedMine) ||
        (status === "won" && !openedMine && allSafeOpened) ||
        (status === "playing" && !openedMine && !allSafeOpened));
    return {
      name,
      version: definition.version,
      ok,
      result: {
        width,
        height,
        status,
        mines: mineCells.length,
        opened: openedCells.length,
        openedMine,
        allSafeOpened,
      },
    };
  }
  if (name === "minesweeper.timer") {
    const elapsed = Number(record.elapsedSeconds);
    return {
      name,
      version: definition.version,
      ok: record.width === 9 && record.height === 9 && record.started === true && elapsed >= 1,
      result: {
        width: record.width,
        height: record.height,
        started: record.started,
        elapsedSeconds: elapsed,
      },
    };
  }
  if (name === "minesweeper.flags") {
    const width = Number(record.width);
    const height = Number(record.height);
    const valid = (cell: unknown): cell is [number, number] => {
      const pair = cellPair(cell);
      return Boolean(
        pair &&
          pair[0] >= 0 &&
          pair[1] >= 0 &&
          pair[0] < height &&
          pair[1] < width,
      );
    };
    const mineCells = (Array.isArray(record.mineCells) ? record.mineCells : [])
      .map(cellPair)
      .filter(valid);
    const openedCells = (Array.isArray(record.openedCells) ? record.openedCells : [])
      .map(cellPair)
      .filter(valid);
    const flaggedCells = (Array.isArray(record.flaggedCells) ? record.flaggedCells : [])
      .map(cellPair)
      .filter(valid);
    const flagKeys = new Set(flaggedCells.map((cell) => cell[0] * width + cell[1]));
    const openKeys = new Set(openedCells.map((cell) => cell[0] * width + cell[1]));
    const overlap = [...flagKeys].some((cell) => openKeys.has(cell));
    const remaining = Number(record.remainingMines);
    const ok =
      width === 9 &&
      height === 9 &&
      mineCells.length === 10 &&
      flaggedCells.length <= 10 &&
      !overlap &&
      remaining === 10 - flaggedCells.length;
    return {
      name,
      version: definition.version,
      ok,
      result: {
        width,
        height,
        mines: mineCells.length,
        flags: flaggedCells.length,
        remaining,
        overlap,
      },
    };
  }
  if (name === "minesweeper.floodFill") {
    const result = floodFillCheck(record);
    return { name, version: definition.version, ok: result.ok, result: result.result };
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
