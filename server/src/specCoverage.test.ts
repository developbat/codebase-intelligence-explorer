import assert from "node:assert/strict";
import test from "node:test";
import type { Spec } from "../../shared/spec";
import { specCoverage, specCoverageComplete } from "./ai/specCoverage";

function behavior(id: string, covers?: string[]): Spec["behaviors"][number] {
  return {
    id,
    text: id,
    tier: "core",
    covers,
    given: [],
    when: [{ do: "click", ref: "Go" }],
    then: [{ op: "changed", left: { read: "text", ref: "Hint" } }],
    provenance: "user",
  };
}

test("item coverage is computed per checklist item", () => {
  const spec: Spec = {
    id: "coverage",
    rev: 1,
    behaviors: [behavior("b1", ["item-1"]), behavior("b2", ["item-2"])],
    preserve: [],
    oracles: [],
  };
  const report = specCoverage(spec, ["item-1", "item-2", "item-3"]);
  assert.deepEqual(report.covered, { "item-1": ["b1"], "item-2": ["b2"] });
  assert.deepEqual(report.missing, ["item-3"]);
  assert.deepEqual(report.uncoveredBehaviors, []);
  assert.equal(specCoverageComplete(spec, ["item-1", "item-2"]), true);
  assert.equal(specCoverageComplete(spec, ["item-1", "item-3"]), false);
});

test("duplicate item claims and uncovered behaviors are reported", () => {
  const spec: Spec = {
    id: "coverage",
    rev: 1,
    behaviors: [behavior("b1", ["item-1"]), behavior("b2", ["item-1"]), behavior("b3")],
    preserve: [],
    oracles: [],
  };
  const report = specCoverage(spec, ["item-1"]);
  assert.deepEqual(report.covered["item-1"], ["b1", "b2"]);
  assert.deepEqual(report.duplicates, ["item-1"]);
  assert.deepEqual(report.uncoveredBehaviors, ["b3"]);
});

import { checklistItemsNeedingLegacyCheck } from "./ai/specCoverage";

test("only items without spec coverage need a legacy check when bound", () => {
  const coverage = {
    covered: { "item-1": ["b1"] },
    missing: ["item-2"],
    duplicates: [],
    uncoveredBehaviors: [],
  };
  assert.deepEqual(
    checklistItemsNeedingLegacyCheck(coverage, true, ["item-1", "item-2"]),
    ["item-2"],
  );
  assert.deepEqual(
    checklistItemsNeedingLegacyCheck(coverage, false, ["item-1", "item-2"]),
    ["item-1", "item-2"],
  );
  assert.deepEqual(checklistItemsNeedingLegacyCheck(undefined, true, ["item-1"]), []);
});
