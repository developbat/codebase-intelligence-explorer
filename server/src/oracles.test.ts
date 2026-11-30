import assert from "node:assert/strict";
import test from "node:test";
import { ORACLES, ORACLE_SDK_VERSION, runOracle } from "./oracles";
import { ORACLE_GOLDEN } from "./oracles/golden";

test("oracle SDK advertises a versioned registry", () => {
  assert.equal(ORACLE_SDK_VERSION, 1);
  assert.deepEqual(
    ORACLES.map((oracle) => oracle.name).sort(),
    ["chess.legalMoves", "minesweeper.isWon", "sudoku.conflicts"],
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
