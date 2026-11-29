import assert from "node:assert/strict";
import test from "node:test";
import { compactSpec, parseSpec } from "./ai/specPlanner";

test("planner spec parsing keeps semantic refs and user literals", () => {
  const spec = parseSpec({
    id: "spec-1",
    behaviors: [
      {
        id: "b1",
        text: "Clicking the button updates the hint",
        tier: "core",
        given: [],
        when: [{ do: "click", ref: "Go" }],
        then: [
          { op: "changed", left: { read: "text", ref: "Hint" } },
          {
            op: "eq",
            left: { read: "text", ref: "Title" },
            right: { literal: "Merhaba", source: "user" },
          },
        ],
        provenance: "user",
      },
    ],
  });
  assert.equal(spec?.behaviors.length, 1);
  assert.equal(spec?.behaviors[0].when[0]?.ref, "Go");
  assert.equal(spec?.behaviors[0].then[0]?.op, "changed");
  assert.deepEqual(spec?.behaviors[0].then[1]?.right, {
    literal: "Merhaba",
    source: "user",
  });
  assert.match(compactSpec(spec!), /"ref":"Hint"/);
});

test("planner spec parsing drops invented literals and empty behaviors", () => {
  const spec = parseSpec({
    behaviors: [
      {
        text: "Invalid literal",
        when: [{ do: "click", ref: "Go" }],
        then: [
          {
            op: "eq",
            left: { read: "count", ref: "Cells" },
            right: { literal: 7, source: "model" },
          },
        ],
      },
    ],
  });
  assert.equal(spec?.behaviors[0].then.length, 0);
  assert.equal(parseSpec({ behaviors: [] }), undefined);
  assert.equal(parseSpec({ behaviors: [{ text: "" }] }), undefined);
});

test("selectors and expectations are not accepted in a planner spec", () => {
  const spec = parseSpec({
    behaviors: [
      {
        text: "No raw selector",
        when: [{ do: "click", ref: "#go" }],
        then: [{ op: "changed", left: { read: "text", ref: "Hint" } }],
      },
    ],
  });
  // A raw selector is an executor leak; it must not be accepted as a ref.
  assert.equal(spec?.behaviors[0].when.length, 0);
});
