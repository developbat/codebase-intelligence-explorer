import assert from "node:assert/strict";
import test from "node:test";
import {
  browserCheckTarget,
  markToleratedCaseOnlyFailures,
  normalizeLocalPreviewUrl,
} from "./browserCheck";
import { normalizeBrowserSteps, textMatchesIgnoringCase } from "../../shared/browserCheck";

test("browser check treats a dev-server URL as url even when passed in path", () => {
  assert.equal(
    browserCheckTarget("demo", "http://127.0.0.1:8501"),
    "http://127.0.0.1:8501/",
  );
  assert.equal(
    browserCheckTarget("demo", "localhost:8501"),
    "http://localhost:8501/",
  );
  assert.equal(
    browserCheckTarget("demo", "127.0.0.1:8501/app"),
    "http://127.0.0.1:8501/app",
  );
  assert.match(browserCheckTarget("demo", "index.html"), /\/preview\/index\.html$/);
  assert.equal(
    browserCheckTarget("demo", "index.html", "http://127.0.0.1:8501"),
    "http://127.0.0.1:8501/",
  );
  assert.throws(() => browserCheckTarget("demo", "https://example.com"), /localhost/);
});

test("browser check rejects the B.A.D IDE server as a project target", () => {
  const previous = process.env.CIE_BROWSER_BASE;
  process.env.CIE_BROWSER_BASE = "http://127.0.0.1:50442";
  try {
    assert.throws(
      () => browserCheckTarget("demo", "http://localhost:50442/"),
      /B\.A\.D IDE app server/,
    );
    assert.equal(
      browserCheckTarget("demo", "http://127.0.0.1:50442/api/projects/demo/preview/index.html"),
      "http://127.0.0.1:50442/api/projects/demo/preview/index.html",
    );
  } finally {
    if (previous === undefined) delete process.env.CIE_BROWSER_BASE;
    else process.env.CIE_BROWSER_BASE = previous;
  }
});


test("browser steps accept model aliases before launch", () => {
  const steps = normalizeBrowserSteps([
    { action: "click", selector: "#play" },
    { action: "press", key: "Enter" },
    { action: "wait", selector: ".score" },
    { action: "wait", text: "Ready" },
    {
      action: "eval",
      expression: "document.querySelector('#score').textContent",
      expected: "0",
    },
    { action: "expectStable", selector: ".score", maxChanges: 1, durationMs: 900 },
    { action: "evaluate", value: "document.title" },
  ]);
  assert.equal(steps[0].action, "click");
  assert.equal(steps[1].action, "press");
  assert.equal(steps[1].selector, "body");
  assert.equal(steps[1].value, "Enter");
  assert.equal(steps[2].action, "waitForSelector");
  assert.equal(steps[3].action, "waitForText");
  assert.equal(steps[4].action, "eval");
  assert.equal(steps[4].value, "document.querySelector('#score').textContent");
  assert.equal(steps[4].expectText, "0");
  assert.equal(steps[5].maxChanges, 1);
  assert.equal(steps[6].action, "eval");
});

test("browser steps normalize class and attribute assertions", () => {
  const steps = normalizeBrowserSteps([
    { action: "expectClass", selector: "#piece", className: ".selected" },
    {
      action: "expectAttribute",
      selector: "#piece",
      name: "data-team",
      value: "white",
    },
    {
      action: "expectClass",
      selector: "#piece",
      className: "hidden",
      present: false,
    },
  ]);
  assert.equal(steps[0].action, "expectClass");
  assert.equal(steps[0].className, "selected");
  assert.equal(steps[1].action, "expectAttribute");
  assert.equal(steps[1].name, "data-team");
  assert.equal(steps[1].value, "white");
  assert.equal(steps[2].present, false);
});

test("case-only text matching handles Turkish dotted and dotless I", () => {
  assert.equal(textMatchesIgnoringCase("sıra", "Sıra"), true);
  assert.equal(textMatchesIgnoringCase("SIRA", "sıra"), true);
  assert.equal(textMatchesIgnoringCase("sira", "sıra"), false);
  assert.equal(textMatchesIgnoringCase("ready", "not ready"), true);
});

test("only a case-only text failure is tolerated when functional evidence passed", () => {
  const results = [
    { index: 1, action: "eval", ok: true, detail: "same glyphs", durationMs: 1 },
    {
      index: 2,
      action: "expectText",
      ok: false,
      detail: 'Expected #status to contain "sıra", got "Sıra" (case-only mismatch).',
      durationMs: 1,
      caseOnly: true,
    },
  ];
  assert.equal(markToleratedCaseOnlyFailures(results), 1);
  assert.equal(results[1].ok, true);
  assert.match(results[1].detail, /tolerated/i);

  const noEvidence = [
    { index: 1, action: "click", ok: true, detail: "clicked", durationMs: 1 },
    {
      index: 2,
      action: "expectText",
      ok: false,
      detail: "case-only mismatch",
      durationMs: 1,
      caseOnly: true,
    },
  ];
  assert.equal(markToleratedCaseOnlyFailures(noEvidence), 0);
  assert.equal(noEvidence[1].ok, false);

  const hardFailure = [
    { index: 1, action: "eval", ok: true, detail: "evidence", durationMs: 1 },
    {
      index: 2,
      action: "expectText",
      ok: false,
      detail: "case-only mismatch",
      durationMs: 1,
      caseOnly: true,
    },
    { index: 3, action: "expectCount", ok: false, detail: "wrong count", durationMs: 1 },
  ];
  assert.equal(markToleratedCaseOnlyFailures(hardFailure), 0);
  assert.equal(hardFailure[1].ok, false);
});

test("expectText accepts an explicit caseSensitive flag", () => {
  const [step] = normalizeBrowserSteps([
    { action: "expectText", selector: "#status", text: "Sıra", caseSensitive: true },
  ]);
  assert.equal(step.caseSensitive, true);
});

test("browser steps report every invalid step with the accepted shape", () => {
  assert.throws(
    () =>
      normalizeBrowserSteps([
        { action: "eval", expression: "" },
        { action: "wait" },
        { action: "click" },
        { action: "teleport" },
      ]),
    (error: Error) => {
      assert.match(error.message, /Step 1 \(eval\): "value"/);
      assert.match(error.message, /Step 2: "wait" needs/);
      assert.match(error.message, /Step 3 \(click\): "selector"/);
      assert.match(error.message, /Step 4: unknown action "teleport"/);
      return true;
    },
  );
});


test("pressKeys normalizes a key list and rejects an empty call", () => {
  const [step] = normalizeBrowserSteps([
    { action: "pressKeys", keys: ["3", "0", "*", "1", "Enter"] },
  ]);
  assert.equal(step.action, "pressKeys");
  assert.deepEqual(step.keys, ["3", "0", "*", "1", "Enter"]);
  const [fromValue] = normalizeBrowserSteps([
    { action: "pressKeys", value: "3,0,*,1,Enter" },
  ]);
  assert.deepEqual(fromValue.keys, ["3", "0", "*", "1", "Enter"]);
  assert.throws(
    () => normalizeBrowserSteps([{ action: "pressKeys" }]),
    /keys.*non-empty/i,
  );
});

test("rewrites an old preview port but leaves other localhost apps alone", () => {
  const base = "http://127.0.0.1:6000";
  assert.equal(
    normalizeLocalPreviewUrl(
      "project-1",
      "http://127.0.0.1:4317/api/projects/project-1/preview/index.html?test=1",
      base,
    ),
    "http://127.0.0.1:6000/api/projects/project-1/preview/index.html?test=1",
  );
  assert.equal(
    normalizeLocalPreviewUrl(
      "project-1",
      "http://127.0.0.1:5173/app.html",
      base,
    ),
    "http://127.0.0.1:5173/app.html",
  );
});
