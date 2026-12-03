import assert from "node:assert/strict";
import test from "node:test";

import { resolveSkeleton } from "./newProject";

test("resolves short skeleton aliases", () => {
  assert.equal(resolveSkeleton("react"), "react-vite");
  assert.equal(resolveSkeleton("portal-react"), "portal-react");
  assert.equal(resolveSkeleton("core-php"), "php-web");
  assert.equal(resolveSkeleton("api"), "node-express");
  assert.equal(resolveSkeleton("laravel"), "laravel");
});

test("accepts built-in template ids and rejects unknown skeletons", () => {
  assert.equal(resolveSkeleton("python-fastapi"), "python-fastapi");
  assert.throws(() => resolveSkeleton("not-a-template"), /Unknown skeleton/);
});
