import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { promisify } from "node:util";
import {
  gitCommit,
  gitCreateBranch,
  gitInfo,
  gitInitialize,
  gitPush,
  gitRemotes,
  gitSetRemote,
} from "./gitAgent";

const run = promisify(execFile);

async function git(root: string, args: string[]) {
  return run("git", ["-C", root, ...args]);
}

test("agent git tools read, commit, branch and set remotes", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "cie-git-"));
  try {
    await git(root, ["init", "-q"]);
    await git(root, ["config", "user.email", "test@example.com"]);
    await git(root, ["config", "user.name", "Test"]);
    await fs.writeFile(path.join(root, "a.txt"), "one\n");
    const first = await gitCommit(root, "feat: first", { stageAll: true });
    assert.ok(first.commit);
    assert.match(await gitInfo(root, "status"), /##/);
    assert.match(await gitInfo(root, "log"), /feat: first/);
    const branch = await gitCreateBranch(root, "feature/test");
    assert.equal(branch.branch, "feature/test");
    assert.match(await gitInfo(root, "branches"), /feature\/test/);
    const bare = path.join(root, "..", `${path.basename(root)}-remote.git`);
    await run("git", ["init", "--bare", "-q", bare]);
    try {
      await gitSetRemote(root, "origin", "https://example.com/owner/repo.git");
      await run("git", ["-C", root, "remote", "set-url", "origin", bare]);
      assert.match(await gitInfo(root, "remotes"), /origin/);
      const pushed = await gitPush(root);
      assert.equal(pushed.remote, "origin");
      assert.equal(pushed.branch, "feature/test");
    } finally {
      await fs.rm(bare, { recursive: true, force: true });
    }
    await fs.writeFile(path.join(root, "a.txt"), "two\n");
    const second = await gitCommit(root, "fix: second", { files: ["a.txt"] });
    assert.ok(second.commit);
    assert.match(second.output, /fix: second/);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test("gitInitialize creates a local repo, initial commit and excludes app metadata", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "cie-git-init-"));
  try {
    await fs.writeFile(path.join(root, "README.md"), "# Demo\n");
    await fs.mkdir(path.join(root, ".cie", "agent"), { recursive: true });
    await fs.writeFile(path.join(root, ".cie", "agent", "PLAN.md"), "# Project plan\n");
    const result = await gitInitialize(root, { initialCommit: true, message: "chore: init" });
    assert.equal(result.initialized, true);
    assert.ok(result.commit);
    assert.match(await gitInfo(root, "log"), /chore: init/);
    assert.equal((await gitInfo(root, "status")).includes(".cie"), false);
    assert.deepEqual(await gitRemotes(root), []);
    const again = await gitInitialize(root);
    assert.equal(again.initialized, false);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});
