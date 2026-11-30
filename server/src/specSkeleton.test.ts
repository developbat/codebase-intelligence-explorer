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
  assert.deepEqual(skeleton.spec.behaviors[0]?.to?.[1]?.right, {
    literal: "Git",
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

test("an acceptance that mentions preserving a click does not hide a static title", () => {
  const skeleton = buildSpecSkeleton([
    {
      id: "task-2",
      title: "index.html içinde #hint metnini 'Hazır', #go düğmesini 'Git' yap",
      acceptance:
        "Sayfa ilk yüklendiğinde #hint 'Hazır' ve #go 'Git' okunur. #go tıklandığında app.js davranışı değişmez.",
    },
  ]);
  assert.deepEqual(skeleton.covered, ["task-2"]);
  assert.deepEqual(skeleton.spec.behaviors[0]?.to?.[0]?.left.ref, "hint");
  assert.deepEqual(skeleton.spec.behaviors[0]?.to?.[0]?.right, {
    literal: "Hazır",
    source: "user",
  });
  assert.deepEqual(skeleton.spec.behaviors[0]?.to?.[1]?.left.ref, "go");
  assert.deepEqual(skeleton.spec.behaviors[0]?.to?.[1]?.right, {
    literal: "Git",
    source: "user",
  });
});

test("acceptance literals are used when the title has no values", () => {
  const skeleton = buildSpecSkeleton([
    {
      id: "task-2",
      title: "index.html içindeki #hint ve #go metinlerini güncelle",
      acceptance:
        "browser_check ile index.html açıldığında #hint metni tam olarak 'Hazır', #go düğme metni tam olarak 'Git' okunur; app.js değişmemiştir ve #go tıklandığında #hint 'Tıklandı' olur.",
    },
  ]);
  assert.deepEqual(skeleton.covered, ["task-2"]);
  assert.deepEqual(
    skeleton.spec.behaviors[0]?.to?.map((relation) => [
      relation.left.ref,
      relation.right && "literal" in relation.right ? relation.right.literal : null,
    ]),
    [
      ["hint", "Hazır"],
      ["go", "Git"],
    ],
  );
});

test("suffixed Turkish colors and explicit rgb values stay style relations", () => {
  const skeleton = buildSpecSkeleton([
    {
      id: "task-1",
      title: "h1 rengini kırmızıya çevir",
      acceptance: "h1 hesaplanmış rengi 'rgb(255, 0, 0)' olmalı",
    },
  ]);
  const relation = skeleton.spec.behaviors[0]?.to?.[0];
  assert.equal(relation?.left.read, "style");
  assert.equal(relation?.left.name, "color");
  assert.equal(relation?.right && "literal" in relation.right ? relation.right.literal : null, "red");
});

test("file extensions are not semantic class targets", () => {
  const skeleton = buildSpecSkeleton([
    { id: "task-1", title: "app.py içine /health rotasını ekle", acceptance: "" },
    { id: "task-2", title: "test_app.py içine /health testini ekle", acceptance: "" },
  ]);
  assert.deepEqual(skeleton.unresolved, ["task-1", "task-2"]);
  assert.equal(skeleton.spec.behaviors.length, 0);
});

test("a hidden window.__cieProbe hook is not a visibility target", () => {
  const skeleton = buildSpecSkeleton([
    {
      id: "task-1",
      title: "index.html içine gizli window.__cieProbe hook'u ekle; görünür tahtayı grid olarak döndür",
      acceptance: "",
    },
  ]);
  assert.equal(skeleton.spec.behaviors.length, 0);
  assert.deepEqual(skeleton.unresolved, ["task-1"]);
});
