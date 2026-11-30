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
