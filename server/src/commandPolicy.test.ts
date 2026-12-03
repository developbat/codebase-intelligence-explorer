import assert from "node:assert/strict";
import test from "node:test";

import { classifyAgentCommand } from "./ai/commandPolicy";

test("classifies safe read and build commands", () => {
  assert.equal(classifyAgentCommand("ls -la"), "read");
  assert.equal(classifyAgentCommand("git status"), "read");
  assert.equal(classifyAgentCommand("npm test -- --run"), "build");
  assert.equal(classifyAgentCommand("php artisan test"), "build");
});

test("classifies installs, network, git writes and destructive commands", () => {
  assert.equal(classifyAgentCommand("composer install"), "install");
  assert.equal(classifyAgentCommand("brew install composer"), "install");
  assert.equal(classifyAgentCommand("curl https://example.com"), "network");
  assert.equal(classifyAgentCommand("git commit -m test"), "git");
  assert.equal(classifyAgentCommand("rm -rf build"), "destructive");
  assert.equal(classifyAgentCommand("sudo brew install php"), "destructive");
});

test("unknown commands remain ask-first", () => {
  assert.equal(classifyAgentCommand("my-custom-script"), "other");
});
