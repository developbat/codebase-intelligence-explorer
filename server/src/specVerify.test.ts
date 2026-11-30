import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import test from "node:test";
import type { Spec, SpecBinding } from "../../shared/spec";
import { compileSpec, specScenarioHash, verifySpec, verifySpecAll } from "./ai/specVerify";

const PAGE = `<!doctype html>
<html><head><meta charset="utf-8"><title>Spec</title></head>
<body>
  <button id="go">Başlat</button>
  <p id="hint">Hazır</p>
  <script>
    document.querySelector('#go').addEventListener('click', function () {
      document.querySelector('#hint').textContent = 'Tıklandı';
    });
  </script>
</body></html>`;

const NOOP_PAGE = PAGE.replace(
  "document.querySelector('#hint').textContent = 'Tıklandı';",
  "",
);

function spec(patch: Partial<Spec> = {}): Spec {
  return {
    id: "spec-test",
    rev: 1,
    behaviors: [
      {
        id: "b1",
        text: "Clicking the button updates the hint",
        tier: "core",
        given: [],
        when: [{ do: "click", ref: "Go" }],
        then: [{ op: "changed", left: { read: "text", ref: "Hint" } }],
        provenance: "user",
      },
    ],
    preserve: [],
    oracles: [],
    ...patch,
  };
}

function binding(patch: Partial<SpecBinding> = {}): SpecBinding {
  return {
    specRev: 1,
    refs: {
      Go: { locator: "#go", cardinality: 1 },
      Hint: { locator: "#hint", cardinality: 1 },
    },
    ...patch,
  };
}

async function withPage<T>(
  html: string,
  run: (url: string) => Promise<T>,
): Promise<T> {
  const server = http.createServer((_request, response) => {
    response.setHeader("Content-Type", "text/html; charset=utf-8");
    response.end(html);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as AddressInfo;
  try {
    return await run(`http://127.0.0.1:${address.port}/`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test("compileSpec produces deterministic layered steps and hashes", () => {
  const first = compileSpec(spec(), binding(), "b1");
  const second = compileSpec(spec(), binding(), "b1");
  assert.deepEqual(first, second);
  assert.equal(first.steps[0]?.action, "eval");
  assert.match(String(first.steps[0]?.value), /FAIL:binding/);
  assert.equal(first.steps[1]?.action, "eval");
  assert.equal(first.steps[2]?.action, "click");
  assert.equal(first.steps[3]?.action, "eval");

  const changedCardinality = binding({
    refs: { ...binding().refs, Hint: { locator: "#hint", cardinality: 2 } },
  });
  assert.notEqual(
    specScenarioHash(spec(), binding(), "b1"),
    specScenarioHash(spec(), changedCardinality, "b1"),
  );
});

test("a real page change passes L0-L3", async () => {
  const verdict = await withPage(PAGE, (url) =>
    verifySpec({
      spec: spec(),
      binding: binding(),
      behaviorId: "b1",
      projectId: "spec-verify-test",
      rootPath: process.cwd(),
      url,
    }),
  );
  assert.equal(verdict.status, "pass");
  assert.equal(verdict.layer, "L3");
  assert.equal(verdict.blame, "none");
  assert.match(verdict.evidence.join("\n"), /PASS #/);
});

test("a bad locator cardinality is blamed on the binding", async () => {
  const verdict = await withPage(PAGE, (url) =>
    verifySpec({
      spec: spec(),
      binding: binding({
        refs: { ...binding().refs, Hint: { locator: "#hint", cardinality: 2 } },
      }),
      behaviorId: "b1",
      projectId: "spec-verify-test",
      rootPath: process.cwd(),
      url,
    }),
  );
  assert.equal(verdict.status, "fail");
  assert.equal(verdict.layer, "L1");
  assert.equal(verdict.blame, "binding");
});

test("a no-op action is blamed on the app at L2", async () => {
  const verdict = await withPage(NOOP_PAGE, (url) =>
    verifySpec({
      spec: spec(),
      binding: binding(),
      behaviorId: "b1",
      projectId: "spec-verify-test",
      rootPath: process.cwd(),
      url,
    }),
  );
  assert.equal(verdict.status, "fail");
  assert.equal(verdict.layer, "L2");
  assert.equal(verdict.blame, "app");
});

test("an already-true static expectation is rejected as a vacuous check", async () => {
  const vacuous = spec({
    behaviors: [
      {
        id: "b1",
        text: "The hint is Hazır",
        tier: "core",
        given: [],
        when: [{ do: "click", ref: "Go" }],
        then: [
          {
            op: "eq",
            left: { read: "text", ref: "Hint" },
            right: { literal: "Hazır", source: "user" },
          },
        ],
        provenance: "user",
      },
    ],
  });
  const verdict = await withPage(PAGE, (url) =>
    verifySpec({
      spec: vacuous,
      binding: binding(),
      behaviorId: "b1",
      projectId: "spec-verify-test",
      rootPath: process.cwd(),
      url,
    }),
  );
  assert.equal(verdict.status, "fail");
  assert.equal(verdict.layer, "C");
  assert.equal(verdict.blame, "harness");
});

test("a static final-state relation is valid when there is no action", async () => {
  const staticSpec = spec({
    behaviors: [
      {
        id: "b1",
        text: "The hint is Hazır",
        tier: "core",
        given: [],
        when: [],
        then: [
          {
            op: "eq",
            left: { read: "text", ref: "Hint" },
            right: { literal: "Hazır", source: "user" },
          },
        ],
        provenance: "user",
      },
    ],
  });
  const verdict = await withPage(PAGE, (url) =>
    verifySpec({
      spec: staticSpec,
      binding: binding(),
      behaviorId: "b1",
      projectId: "spec-verify-test",
      rootPath: process.cwd(),
      url,
    }),
  );
  assert.equal(verdict.status, "pass");
  assert.equal(verdict.layer, "L3");
});

test("a target behavior checks final-state relations without an action", async () => {
  const target: Spec = spec({
    behaviors: [
      {
        id: "b1",
        text: "The hint reads Hazır",
        tier: "core",
        kind: "target",
        given: [],
        when: [],
        then: [],
        to: [
          {
            op: "eq",
            left: { read: "text", ref: "Hint" },
            right: { literal: "Hazır", source: "user" },
          },
        ],
        provenance: "user",
      },
    ],
  });
  const verdict = await withPage(PAGE, (url) =>
    verifySpec({
      spec: target,
      binding: binding(),
      behaviorId: "b1",
      projectId: "spec-verify-test",
      rootPath: process.cwd(),
      url,
    }),
  );
  assert.equal(verdict.status, "pass");
  assert.equal(verdict.layer, "L3");
});

async function withTwoPages<T>(
  beforeHtml: string,
  afterHtml: string,
  run: (beforeUrl: string, afterUrl: string) => Promise<T>,
): Promise<T> {
  const server = http.createServer((request, response) => {
    response.setHeader("Content-Type", "text/html; charset=utf-8");
    response.end(request.url === "/after" ? afterHtml : beforeHtml);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as AddressInfo;
  try {
    return await run(
      `http://127.0.0.1:${address.port}/before`,
      `http://127.0.0.1:${address.port}/after`,
    );
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test("target baseline distinguishes a real change from an already-satisfied state", async () => {
  const target: Spec = spec({
    behaviors: [
      {
        id: "b1",
        text: "The hint reads Hazır",
        tier: "core",
        kind: "target",
        given: [],
        when: [],
        then: [],
        to: [
          {
            op: "eq",
            left: { read: "text", ref: "Hint" },
            right: { literal: "Hazır", source: "user" },
          },
        ],
        provenance: "user",
      },
    ],
  });
  const before = PAGE.replace("Hazır", "Eski");
  const real = await withTwoPages(before, PAGE, (baselineUrl, url) =>
    verifySpec({
      spec: target,
      binding: binding(),
      behaviorId: "b1",
      projectId: "spec-verify-test",
      rootPath: process.cwd(),
      url,
      baselineUrl,
    }),
  );
  assert.equal(real.status, "pass");
  assert.equal(real.layer, "L3");

  const already = await withTwoPages(PAGE, PAGE, (baselineUrl, url) =>
    verifySpec({
      spec: target,
      binding: binding(),
      behaviorId: "b1",
      projectId: "spec-verify-test",
      rootPath: process.cwd(),
      url,
      baselineUrl,
    }),
  );
  assert.equal(already.status, "already_satisfied");
  assert.match(already.evidence.join("\n"), /already satisfied/);
});

test("verifySpecAll maps behaviors to checklist coverage", async () => {
  const covered: Spec = spec({
    behaviors: [
      {
        id: "b1",
        text: "Click changes the hint",
        tier: "core",
        covers: ["item-1"],
        given: [],
        when: [{ do: "click", ref: "Go" }],
        then: [{ op: "changed", left: { read: "text", ref: "Hint" } }],
        provenance: "user",
      },
      {
        id: "b2",
        text: "The hint is visible",
        tier: "core",
        covers: ["item-2"],
        kind: "target",
        given: [],
        when: [],
        then: [],
        to: [
          {
            op: "eq",
            left: { read: "visible", ref: "Hint" },
            right: { literal: true, source: "user" },
          },
        ],
        provenance: "user",
      },
    ],
  });
  const result = await withPage(PAGE, (url) =>
    verifySpecAll({
      spec: covered,
      binding: binding(),
      checklistIds: ["item-1", "item-2"],
      projectId: "spec-verify-test",
      rootPath: process.cwd(),
      url,
    }),
  );
  assert.equal(result.summary.complete, true);
  assert.deepEqual(result.summary.missing, []);
  assert.equal(result.summary.items.find((item) => item.id === "item-1")?.status, "pass");
  assert.equal(result.summary.items.find((item) => item.id === "item-2")?.status, "pass");

  const missing = await withPage(PAGE, (url) =>
    verifySpecAll({
      spec: covered,
      binding: binding(),
      checklistIds: ["item-1", "item-3"],
      projectId: "spec-verify-test",
      rootPath: process.cwd(),
      url,
    }),
  );
  assert.equal(missing.summary.complete, false);
  assert.deepEqual(missing.summary.missing, ["item-3"]);
});

test("verifySpecAll reports a failing covered item", async () => {
  const failing: Spec = spec({
    behaviors: [
      {
        id: "b1",
        text: "The hint is wrong",
        tier: "core",
        covers: ["item-1"],
        kind: "target",
        given: [],
        when: [],
        then: [],
        to: [
          {
            op: "eq",
            left: { read: "text", ref: "Hint" },
            right: { literal: "Yanlış", source: "user" },
          },
        ],
        provenance: "user",
      },
    ],
  });
  const result = await withPage(PAGE, (url) =>
    verifySpecAll({
      spec: failing,
      binding: binding(),
      checklistIds: ["item-1"],
      projectId: "spec-verify-test",
      rootPath: process.cwd(),
      url,
    }),
  );
  assert.equal(result.summary.complete, false);
  assert.deepEqual(result.summary.failed, ["item-1"]);
  assert.equal(result.summary.items[0]?.blame, "app");
});

test("a behavior without a then relation is observed, not failed", async () => {
  const observed = spec({
    behaviors: [
      {
        id: "b1",
        text: "Inspect the hint",
        tier: "core",
        given: [],
        when: [],
        then: [],
        provenance: "user",
      },
    ],
  });
  const verdict = await withPage(PAGE, (url) =>
    verifySpec({
      spec: observed,
      binding: binding(),
      behaviorId: "b1",
      projectId: "spec-verify-test",
      rootPath: process.cwd(),
      url,
    }),
  );
  assert.equal(verdict.status, "observed");
  assert.equal(verdict.blame, "none");
});

function invariant(relation: Spec["behaviors"][number]["holds"] extends (infer R)[] | undefined ? R : never): Spec {
  return spec({
    behaviors: [
      {
        id: "b1",
        text: "Invariant holds",
        tier: "core",
        kind: "invariant",
        control: "blank-dom",
        given: [],
        when: [],
        then: [],
        holds: [relation],
        provenance: "user",
      },
    ],
  });
}

test("a vacuous invariant is rejected by the blank-DOM control", async () => {
  const verdict = await withPage(PAGE, (url) =>
    verifySpec({
      spec: invariant({
        op: "gt",
        left: { read: "count", ref: "Hint" },
        right: { literal: -1, source: "user" },
      }),
      binding: binding(),
      behaviorId: "b1",
      projectId: "spec-verify-test",
      rootPath: process.cwd(),
      url,
    }),
  );
  assert.equal(verdict.status, "fail");
  assert.equal(verdict.layer, "C");
  assert.equal(verdict.blame, "spec");
  assert.match(verdict.evidence.join("\n"), /vacuous/);
});

test("a meaningful invariant passes the blank-DOM control", async () => {
  const verdict = await withPage(PAGE, (url) =>
    verifySpec({
      spec: invariant({
        op: "eq",
        left: { read: "count", ref: "Hint" },
        right: { literal: 1, source: "user" },
      }),
      binding: binding(),
      behaviorId: "b1",
      projectId: "spec-verify-test",
      rootPath: process.cwd(),
      url,
    }),
  );
  assert.equal(verdict.status, "pass");
  assert.equal(verdict.layer, "L3");
});

const DATA_REF_PAGE = `<!doctype html>
<html><head><meta charset="utf-8"><title>Spec</title></head>
<body><p data-ref="Hint">Hazır</p></body></html>`;

function dataRefTarget(): Spec {
  return spec({
    behaviors: [
      {
        id: "b1",
        text: "The hint reads Hazır",
        tier: "core",
        kind: "target",
        given: [],
        when: [],
        then: [],
        to: [
          {
            op: "eq",
            left: { read: "text", ref: "Hint" },
            right: { literal: "Hazır", source: "user" },
          },
        ],
        provenance: "user",
      },
    ],
  });
}

test("data-ref binding passes L1 and a renamed attribute fails L1 as a binding mutation", async () => {
  const bound = binding({ refs: { Hint: { locator: '[data-ref="Hint"]', cardinality: 1 } } });
  const pass = await withPage(DATA_REF_PAGE, (url) =>
    verifySpec({
      spec: dataRefTarget(),
      binding: bound,
      behaviorId: "b1",
      projectId: "spec-verify-test",
      rootPath: process.cwd(),
      url,
    }),
  );
  assert.equal(pass.status, "pass");
  assert.equal(pass.layer, "L3");

  const mutated = DATA_REF_PAGE.replace('data-ref="Hint"', 'data-ref="Other"');
  const fail = await withPage(mutated, (url) =>
    verifySpec({
      spec: dataRefTarget(),
      binding: bound,
      behaviorId: "b1",
      projectId: "spec-verify-test",
      rootPath: process.cwd(),
      url,
    }),
  );
  assert.equal(fail.status, "fail");
  assert.equal(fail.layer, "L1");
  assert.equal(fail.blame, "binding");
});

test("a data-ref locator that names another ref violates the contract", async () => {
  const verdict = await withPage(DATA_REF_PAGE, (url) =>
    verifySpec({
      spec: dataRefTarget(),
      binding: binding({
        refs: { Hint: { locator: '[data-ref="Other"]', cardinality: 1 } },
      }),
      behaviorId: "b1",
      projectId: "spec-verify-test",
      rootPath: process.cwd(),
      url,
    }),
  );
  assert.equal(verdict.status, "fail");
  assert.equal(verdict.layer, "C");
  assert.equal(verdict.blame, "spec");
});
