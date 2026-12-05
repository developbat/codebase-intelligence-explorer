import assert from "node:assert/strict";
import test from "node:test";
import type { Spec } from "../../shared/spec";
import {
  oracleProbeExpression,
  oracleProbeInstruction,
  validateOracleInput,
} from "./oracles/probes";

function spec(): Spec {
  return {
    id: "probe",
    rev: 1,
    behaviors: [
      {
        id: "b1",
        text: "Minesweeper safe open",
        tier: "core",
        kind: "interaction",
        given: [],
        when: [],
        then: [],
        oracle: { name: "minesweeper.hasOpenedMine" },
        provenance: "derived",
      },
    ],
    preserve: [],
    oracles: [],
  };
}

test("the probe instruction is restated even when the binding is auto-bound", () => {
  const instruction = oracleProbeInstruction(spec(), {
    specRev: 1,
    refs: {},
    probe: "() => window.__cieProbe()",
  });
  assert.match(instruction, /window\.__cieProbe/);
  assert.match(instruction, /MUST be arrays, never counts/);
  assert.match(oracleProbeExpression(spec()) ?? "", /window\.__cieProbe/);
  assert.match(oracleProbeExpression(spec()) ?? "", /typeof probe === "function"/);
});

test("a non-probe oracle does not inject the Minesweeper adapter", () => {
  const value = spec();
  value.behaviors[0].oracle = { name: "TypecheckBuildPasses" };
  assert.equal(oracleProbeExpression(value), null);
});

test("the probe shape validator names the wrong field", () => {
  assert.match(
    validateOracleInput("minesweeper.hasOpenedMine", {
      width: 9,
      height: 9,
      mineCells: 10,
      openedCells: [],
    }) ?? "",
    /mineCells must be an array/,
  );
  assert.equal(
    validateOracleInput("minesweeper.hasOpenedMine", {
      width: 9,
      height: 9,
      mineCells: [1],
      openedCells: [],
    }),
    null,
  );
});

test("the flags oracle requires flaggedCells and remainingMines", () => {
  assert.match(
    validateOracleInput("minesweeper.flags", {
      width: 9,
      height: 9,
      mineCells: [[0, 0]],
      openedCells: [],
    }) ?? "",
    /probe\.flaggedCells must be an array/,
  );
  assert.match(
    validateOracleInput("minesweeper.flags", {
      width: 9,
      height: 9,
      mineCells: [[0, 0]],
      openedCells: [],
      flaggedCells: [[1, 1]],
    }) ?? "",
    /probe\.remainingMines must be a number/,
  );
  assert.equal(
    validateOracleInput("minesweeper.flags", {
      width: 9,
      height: 9,
      mineCells: [[0, 0]],
      openedCells: [],
      flaggedCells: [[1, 1]],
      remainingMines: 9,
    }),
    null,
  );
});

test("the timer, outcome and resetState oracles name their probe fields", () => {
  const base = { width: 9, height: 9, mineCells: [], openedCells: [] };
  assert.match(
    validateOracleInput("minesweeper.timer", base) ?? "",
    /probe\.started must be a boolean/,
  );
  assert.match(
    validateOracleInput("minesweeper.outcome", base) ?? "",
    /probe\.status must be a string/,
  );
  assert.match(
    validateOracleInput("minesweeper.resetState", base) ?? "",
    /probe\.status must be a string/,
  );
});
