import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import test from "node:test";
import type { Spec, SpecBinding } from "../../shared/spec";
import { verifySpec } from "./ai/specVerify";

const PAGE = `<!doctype html>
<html><head><meta charset="utf-8"><title>Corpus</title></head>
<body>
  <button id="go">Başlat</button>
  <p id="hint">Hazır</p>
  <script>
    document.querySelector('#go').addEventListener('click', function () {
      document.querySelector('#hint').textContent = 'Tıklandı';
    });
  </script>
</body></html>`;

const BROKEN_PAGE = PAGE.replace(
  "document.querySelector('#hint').textContent = 'Tıklandı';",
  "",
);

const ERROR_PAGE = `<!doctype html><html><body>
  <p id="hint">Hazır</p>
  <script>throw new Error('boom');</script>
</body></html>`;

function interactionSpec(): Spec {
  return {
    id: "corpus-interaction",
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

async function withPage<T>(html: string, run: (url: string) => Promise<T>): Promise<T> {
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

async function verdictFor(html: string, spec: Spec, specBinding: SpecBinding) {
  return withPage(html, (url) =>
    verifySpec({
      spec,
      binding: specBinding,
      behaviorId: spec.behaviors[0]?.id ?? "b1",
      projectId: "spec-corpus",
      rootPath: process.cwd(),
      url,
    }),
  );
}

test("corpus: correct app and spec pass L3", async () => {
  const verdict = await verdictFor(PAGE, interactionSpec(), binding());
  assert.equal(verdict.status, "pass");
  assert.equal(verdict.layer, "L3");
  assert.equal(verdict.blame, "none");
});

test("corpus: broken app is an app failure at L2", async () => {
  const verdict = await verdictFor(BROKEN_PAGE, interactionSpec(), binding());
  assert.equal(verdict.status, "fail");
  assert.equal(verdict.layer, "L2");
  assert.equal(verdict.blame, "app");
});

test("corpus: bad binding cardinality is a binding failure at L1", async () => {
  const verdict = await verdictFor(
    PAGE,
    interactionSpec(),
    binding({ refs: { ...binding().refs, Hint: { locator: "#hint", cardinality: 2 } } }),
  );
  assert.equal(verdict.status, "fail");
  assert.equal(verdict.layer, "L1");
  assert.equal(verdict.blame, "binding");
});

test("corpus: a vacuous check is a harness failure at C", async () => {
  const vacuous: Spec = {
    id: "corpus-vacuous",
    rev: 1,
    behaviors: [
      {
        id: "b1",
        text: "The hint is visible after a click",
        tier: "core",
        given: [],
        when: [{ do: "click", ref: "Go" }],
        then: [
          {
            op: "eq",
            left: { read: "visible", ref: "Hint" },
            right: { literal: true, source: "user" },
          },
        ],
        provenance: "user",
      },
    ],
    preserve: [],
    oracles: [],
  };
  const verdict = await verdictFor(PAGE, vacuous, binding());
  assert.equal(verdict.status, "fail");
  assert.equal(verdict.layer, "C");
  assert.equal(verdict.blame, "harness");
});

test("corpus: a stale binding revision is a spec failure at C", async () => {
  const verdict = await verdictFor(PAGE, interactionSpec(), binding({ specRev: 2 }));
  assert.equal(verdict.status, "fail");
  assert.equal(verdict.layer, "C");
  assert.equal(verdict.blame, "spec");
});

test("corpus: uncaught page errors are an app failure at L0", async () => {
  const visible: Spec = {
    id: "corpus-page-error",
    rev: 1,
    behaviors: [
      {
        id: "b1",
        text: "The hint is visible",
        tier: "core",
        given: [],
        when: [],
        then: [
          {
            op: "eq",
            left: { read: "visible", ref: "Hint" },
            right: { literal: true, source: "user" },
          },
        ],
        provenance: "user",
      },
    ],
    preserve: [],
    oracles: [],
  };
  const verdict = await verdictFor(ERROR_PAGE, visible, {
    specRev: 1,
    refs: { Hint: { locator: "#hint", cardinality: 1 } },
  });
  assert.equal(verdict.status, "fail");
  assert.equal(verdict.layer, "L0");
  assert.equal(verdict.blame, "app");
});
