import assert from "node:assert/strict";
import test from "node:test";

import { detectAgentProfile, profileSkills } from "../../shared/agentProfiles";

test("detects frontend, backend, fullstack and specialist profiles", () => {
  assert.equal(detectAgentProfile({ frameworks: ["React", "Vite"] }), "frontend");
  assert.equal(detectAgentProfile({ frameworks: ["Express"] }), "backend");
  assert.equal(
    detectAgentProfile({ frameworks: ["React", "Express"], files: ["src/App.tsx", "server/index.ts"] }),
    "fullstack",
  );
  assert.equal(detectAgentProfile({ instruction: "security audit this login flow" }), "security");
  assert.equal(detectAgentProfile({ instruction: "review the diff for regressions" }), "reviewer");
  assert.equal(detectAgentProfile({ instruction: "add e2e coverage for checkout" }), "testing");
  assert.equal(detectAgentProfile({ frameworks: ["Phaser"] }), "game");
});

test("profile skills match the focused built-in packs", () => {
  const frontend = profileSkills("frontend", {});
  assert.deepEqual(frontend.skills, [
    "accessibility-audit",
    "runtime-ui-debugging",
    "test-writer",
  ]);
  const auto = profileSkills("auto", { frameworks: ["React"] });
  assert.equal(auto.id, "frontend");
  assert.ok(auto.skills.includes("accessibility-audit"));
});
