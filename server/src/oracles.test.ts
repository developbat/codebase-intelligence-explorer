import assert from "node:assert/strict";
import test from "node:test";
import { ORACLES, ORACLE_SDK_VERSION, runOracle } from "./oracles";
import { ORACLE_GOLDEN } from "./oracles/golden";

test("oracle SDK advertises a versioned registry", () => {
  assert.equal(ORACLE_SDK_VERSION, 1);
  assert.deepEqual(
    ORACLES.map((oracle) => oracle.name).sort(),
    [
      "chess.hasLegalMove",
      "chess.legalMoves",
      "minesweeper.flags",
      "minesweeper.outcome",
      "minesweeper.resetState",
      "minesweeper.secondOpen",
      "minesweeper.timer",
      "minesweeper.floodFill",
      "minesweeper.hasOpenedMine",
      "minesweeper.isWon",
      "minesweeper.probeShape",
      "minesweeper.safeFirstClick",
      "sudoku.conflicts",
    ].sort(),
  );
});

test("golden vectors match the Node-side oracles", () => {
  for (const golden of ORACLE_GOLDEN) {
    const run = runOracle(golden.name, golden.input);
    assert.deepEqual(run.result, golden.expected, golden.name);
  }
});

test("unknown oracles fail instead of silently passing", () => {
  assert.throws(() => runOracle("chess.bestMove", {}), /unknown oracle/);
});

test("sudoku oracle supports an 8x8 board with 2x4 boxes", () => {
  const grid = Array.from({ length: 8 }, () => Array(8).fill(0));
  grid[0]![0] = 1;
  grid[1]![1] = 2;
  const run = runOracle("sudoku.conflicts", { grid, size: 8, boxRows: 2, boxCols: 4 });
  assert.equal(run.ok, true);
  assert.deepEqual(run.result, {
    valid: true,
    solved: false,
    empty: 62,
    conflicts: [],
  });
});
