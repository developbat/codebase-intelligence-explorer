import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import type { Spec } from "../../shared/spec";
import { bindSpecFromProject, dataRefName } from "./ai/specBinder";

function spec(): Spec {
  return {
    id: "binder",
    rev: 3,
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
          {
            op: "eq",
            left: { read: "text", ref: "Title" },
            right: { literal: "Başlık", source: "user" },
          },
        ],
        provenance: "user",
      },
    ],
    preserve: [],
    oracles: [],
  };
}

test("the binder prefers the data-ref contract and unique ids", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "spec-binder-"));
  try {
    await mkdir(path.join(root, "src"), { recursive: true });
    await writeFile(
      path.join(root, "index.html"),
      '<h1 id="Title">Başlık</h1>\n<p data-ref="Hint">Hazır</p>\n',
    );
    await writeFile(path.join(root, "src", "app.js"), "export const x = 1;\n");
    const result = await bindSpecFromProject(
      { rootPath: root, files: ["index.html", "src/app.js"] },
      spec(),
    );
    assert.deepEqual(result.unresolved, []);
    assert.equal(result.binding?.specRev, 3);
    assert.deepEqual(result.binding?.refs.Hint, {
      locator: '[data-ref="Hint"]',
      cardinality: 1,
    });
    assert.deepEqual(result.binding?.refs.Title, { locator: "#Title", cardinality: 1 });
    assert.equal(dataRefName(result.binding?.refs.Hint?.locator ?? ""), "Hint");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("the binder keeps resolved refs when another ref is ambiguous", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "spec-binder-"));
  try {
    await writeFile(
      path.join(root, "index.html"),
      '<p data-ref="Hint">A</p>\n<p data-ref="Hint">B</p>\n<h1 id="Title">T</h1>\n',
    );
    const result = await bindSpecFromProject(
      { rootPath: root, files: ["index.html"] },
      spec(),
    );
    // Ambiguous refs stay unresolved, but a unique ref is still gated.
    assert.deepEqual(result.binding?.refs.Title, { locator: "#Title", cardinality: 1 });
    assert.equal(result.binding?.refs.Hint, undefined);
    assert.deepEqual(result.unresolved, ["Hint"]);
    assert.match(result.evidence.join("\n"), /duplicate data-ref/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("the binder falls back to a unique tag or class", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "spec-binder-"));
  try {
    await writeFile(
      path.join(root, "index.html"),
      '<h1 class="headline">Başlık</h1>\n<p class="hint">Hazır</p>\n',
    );
    const tagSpec = spec();
    tagSpec.behaviors[0]!.to = [
      {
        op: "eq",
        left: { read: "text", ref: "H1" },
        right: { literal: "Başlık", source: "user" },
      },
    ];
    const tag = await bindSpecFromProject({ rootPath: root, files: ["index.html"] }, tagSpec);
    assert.deepEqual(tag.binding?.refs.H1, { locator: "h1", cardinality: 1 });

    const classSpec = spec();
    classSpec.behaviors[0]!.to = [
      {
        op: "eq",
        left: { read: "text", ref: "hint" },
        right: { literal: "Hazır", source: "user" },
      },
    ];
    const klass = await bindSpecFromProject({ rootPath: root, files: ["index.html"] }, classSpec);
    assert.deepEqual(klass.binding?.refs.hint, { locator: ".hint", cardinality: 1 });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
