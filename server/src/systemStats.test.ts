import assert from "node:assert/strict";
import test from "node:test";

import { getSystemStats } from "./systemStats";

test("system stats report CPU, memory, process and disk without shelling out", async () => {
  const stats = await getSystemStats();
  assert.match(stats.timestamp, /^\d{4}-\d{2}-\d{2}T/);
  assert.ok(stats.cpu.cores >= 1);
  assert.ok(stats.cpu.usage >= 0 && stats.cpu.usage <= 100);
  assert.ok(stats.cpu.model.length > 0);
  assert.ok(stats.memory.totalBytes > 0);
  assert.ok(stats.memory.usedBytes >= 0);
  assert.ok(stats.process.rssBytes > 0);
  assert.ok(stats.process.heapTotalBytes > 0);
  assert.ok(stats.process.uptimeSeconds >= 0);
  assert.ok(stats.disk.totalBytes >= 0);
  assert.ok(stats.disk.freeBytes >= 0);
});
