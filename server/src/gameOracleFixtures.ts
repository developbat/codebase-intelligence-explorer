import os from "node:os";
import path from "node:path";
import type { Spec, SpecBinding } from "../../shared/spec";

export interface GameOracleScenario {
  label: string;
  root: string;
  path: string;
  expected: "pass" | "fail";
  spec: Spec;
  binding: SpecBinding;
}

const home = os.homedir();
const bad = path.join(home, "Desktop", "BAD");

const SUDOKU_PROBE = `() => {
  const cells = [...document.querySelectorAll('.cell')];
  const rows = cells.map((cell) => Number(cell.dataset.row)).filter(Number.isInteger);
  const cols = cells.map((cell) => Number(cell.dataset.col)).filter(Number.isInteger);
  const size = Math.max(...rows, ...cols) + 1;
  const grid = Array.from({ length: size }, () => Array(size).fill(0));
  for (const cell of cells) {
    const row = Number(cell.dataset.row);
    const col = Number(cell.dataset.col);
    const value = Number((cell.textContent || '').trim());
    if (Number.isInteger(row) && Number.isInteger(col) && value >= 1 && value <= size) {
      grid[row][col] = value;
    }
  }
  return size === 8
    ? { grid, size, boxRows: 2, boxCols: 4 }
    : { grid, size, boxRows: 3, boxCols: 3 };
}`;

export const GAME_ORACLE_SCENARIOS: Record<string, GameOracleScenario> = {
  sudoku: {
    label: "Sudoku grid has no row/column/box conflicts",
    root: path.join(bad, "game-oracle-sudoku"),
    path: "index.html",
    expected: "pass",
    spec: {
      id: "sudoku-oracle",
      rev: 1,
      behaviors: [
        {
          id: "b1",
          text: "The visible Sudoku grid has no conflicts",
          tier: "core",
          kind: "target",
          given: [],
          when: [],
          then: [],
          to: [],
          oracle: { name: "sudoku.conflicts" },
          provenance: "derived",
        },
      ],
      preserve: [],
      oracles: [{ id: "b1", name: "sudoku.conflicts" }],
    },
    binding: { specRev: 1, refs: {}, probe: SUDOKU_PROBE },
  },
  minesweeper: {
    label: "Opening the first Minesweeper cell never opens a mine",
    root: path.join(bad, "game-oracle-minesweeper"),
    path: "index.html",
    expected: "pass",
    spec: {
      id: "minesweeper-oracle",
      rev: 1,
      behaviors: [
        {
          id: "b1",
          text: "Opening a cell does not open a mine",
          tier: "core",
          kind: "interaction",
          given: [],
          when: [{ do: "click", ref: "Cell" }],
          then: [],
          oracle: { name: "minesweeper.hasOpenedMine" },
          provenance: "derived",
        },
      ],
      preserve: [],
      oracles: [{ id: "b1", name: "minesweeper.hasOpenedMine" }],
    },
    binding: {
      specRev: 1,
      refs: { Cell: { locator: ".cell", cardinality: 81 } },
      probe: "() => window.__mineTest()",
    },
  },
  chess: {
    label: "e4 is a legal opening move in the visible position",
    root: path.join(bad, "game-oracle-chess"),
    path: "index.html",
    expected: "pass",
    spec: {
      id: "chess-oracle",
      rev: 1,
      behaviors: [
        {
          id: "b1",
          text: "e4 is legal for the e2 pawn",
          tier: "core",
          kind: "target",
          given: [],
          when: [],
          then: [],
          to: [],
          oracle: { name: "chess.hasLegalMove" },
          provenance: "derived",
        },
      ],
      preserve: [],
      oracles: [{ id: "b1", name: "chess.hasLegalMove" }],
    },
    binding: {
      specRev: 1,
      refs: {},
      probe: "() => window.__chessTest('e2', 'e4')",
    },
  },
};
