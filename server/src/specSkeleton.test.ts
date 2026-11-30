import assert from "node:assert/strict";
import test from "node:test";
import type { Spec } from "../../shared/spec";
import { buildSpecSkeleton, mergeSpecSkeletons } from "./ai/specSkeleton";
import { lintSpec } from "./ai/specLint";

const CHECKLIST = [
  { id: "task-1", title: "h1 rengini kırmızı yap", acceptance: "" },
  { id: "task-2", title: "index.html içindeki #hint metnini 'Hazır' yap", acceptance: "" },
  { id: "task-3", title: "#go düğmesinin metnini 'Git' yap", acceptance: "" },
  { id: "task-4", title: "skoru iyileştir", acceptance: "" },
];

test("the skeleton derives targets and user literals deterministically", () => {
  const skeleton = buildSpecSkeleton(CHECKLIST);
  assert.deepEqual(skeleton.covered, ["task-1", "task-2", "task-3"]);
  assert.deepEqual(skeleton.unresolved, ["task-4"]);
  assert.equal(skeleton.spec.behaviors.length, 3);
  assert.deepEqual(
    skeleton.spec.behaviors.map((behavior) => behavior.to?.[0]?.left.read),
    ["style", "text", "text"],
  );
  assert.deepEqual(
    skeleton.spec.behaviors.map((behavior) => behavior.to?.[0]?.left.ref),
    ["h1", "hint", "go"],
  );
  assert.deepEqual(
    skeleton.spec.behaviors.map((behavior) => behavior.to?.[0]?.right),
    [
      { literal: "red", source: "user" },
      { literal: "Hazır", source: "user" },
      { literal: "Git", source: "user" },
    ],
  );
  assert.deepEqual(lintSpec(skeleton.spec, { requireCovers: true }), []);
});

test("Turkish apostrophes do not swallow the quoted literal", () => {
  const skeleton = buildSpecSkeleton([
    {
      id: "task-1",
      title: "index.html'de #hint metnini 'Hazır', #go metnini 'Git' yap",
      acceptance: "",
    },
  ]);
  assert.equal(skeleton.spec.behaviors.length, 1);
  assert.deepEqual(skeleton.spec.behaviors[0]?.to?.[0]?.right, {
    literal: "Hazır",
    source: "user",
  });
});

test("the skeleton never invents a literal for an unresolved clause", () => {
  const skeleton = buildSpecSkeleton([{ id: "task-1", title: "skoru iyileştir", acceptance: "" }]);
  assert.equal(skeleton.spec.behaviors.length, 0);
  assert.deepEqual(skeleton.unresolved, ["task-1"]);
});

test("model behaviors cannot overwrite deterministic assertions", () => {
  const skeleton = buildSpecSkeleton(CHECKLIST);
  const model: Spec = {
    id: "model",
    rev: 1,
    behaviors: [
      {
        id: "m1",
        text: "Model re-asserts the title",
        tier: "core",
        kind: "target",
        covers: ["task-1"],
        given: [],
        when: [],
        then: [],
        to: [
          {
            op: "eq",
            left: { read: "text", ref: "h1" },
            right: { literal: "Something else", source: "user" },
          },
        ],
        provenance: "user",
      },
      {
        id: "m2",
        text: "Score is visible",
        tier: "core",
        kind: "target",
        covers: ["task-4"],
        given: [],
        when: [],
        then: [],
        to: [
          {
            op: "eq",
            left: { read: "visible", ref: "score" },
            right: { literal: true, source: "user" },
          },
        ],
        provenance: "user",
      },
    ],
    preserve: [],
    oracles: [],
  };
  const merged = mergeSpecSkeletons(skeleton.spec, model, CHECKLIST.map((item) => item.id));
  assert.equal(merged.behaviors.length, 4);
  assert.deepEqual(
    merged.behaviors.map((behavior) => behavior.covers),
    [["task-1"], ["task-2"], ["task-3"], ["task-4"]],
  );
  assert.deepEqual(merged.behaviors[0]?.to?.[0]?.right, { literal: "red", source: "user" });
  assert.deepEqual(lintSpec(merged, { requireCovers: true }), []);
});

test("interaction clauses are not turned into static targets", () => {
  const skeleton = buildSpecSkeleton([
    {
      id: "task-1",
      title: "Clicking #go updates #hint to 'Tıklandı'",
      acceptance: "",
    },
  ]);
  assert.equal(skeleton.spec.behaviors.length, 0);
  assert.deepEqual(skeleton.unresolved, ["task-1"]);
});
