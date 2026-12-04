import assert from "node:assert/strict";
import test from "node:test";

import { buildProjectSkillBody } from "./projectSkill";

test("builds a project-specific conventions skill", () => {
  const body = buildProjectSkillBody(
    {
      projectName: "demo-portal",
      frameworks: ["React", "Express"],
      languages: { TypeScript: 12, CSS: 3 },
      files: [
        { path: "src/App.tsx" },
        { path: "src/styles.css" },
        { path: "server/index.ts" },
      ] as never,
      tooling: {
        ecosystems: ["node"],
        packageManagers: ["npm"],
        frameworks: ["React", "Express"],
        testCommands: ["npm test"],
        buildCommands: ["npm run build"],
        typecheckCommands: ["npm run typecheck"],
        lintCommands: ["npm run lint"],
        formatCommands: [],
        manifests: ["package.json"],
        testFileCount: 1,
        hasTests: true,
      },
    },
    { dev: "vite", build: "vite build" },
  );
  assert.match(body, /demo-portal conventions/);
  assert.match(body, /React, Express/);
  assert.match(body, /npm run typecheck/);
  assert.match(body, /src\//);
  assert.match(body, /server\//);
  assert.match(body, /npm run dev/);
});
