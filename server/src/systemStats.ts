import fs from "node:fs/promises";
import os from "node:os";

import type { SystemStats } from "../../shared/system";

interface CpuSample {
  idle: number;
  total: number;
}

function readCpuSample(): CpuSample {
  let idle = 0;
  let total = 0;
  for (const cpu of os.cpus()) {
    const times = cpu.times;
    idle += times.idle;
    total += times.user + times.nice + times.sys + times.idle + times.irq;
  }
  return { idle, total };
}

let previousCpu = readCpuSample();

async function readDisk(target: string): Promise<{ path: string; totalBytes: number; freeBytes: number }> {
  try {
    const stats = await fs.statfs(target);
    return {
      path: target,
      totalBytes: Number(stats.bsize) * Number(stats.blocks),
      freeBytes: Number(stats.bsize) * Number(stats.bavail),
    };
  } catch {
    return { path: target, totalBytes: 0, freeBytes: 0 };
  }
}

export async function getSystemStats(): Promise<SystemStats> {
  const current = readCpuSample();
  const totalDelta = current.total - previousCpu.total;
  const idleDelta = current.idle - previousCpu.idle;
  previousCpu = current;

  const usage =
    totalDelta > 0
      ? Math.min(100, Math.max(0, ((totalDelta - idleDelta) / totalDelta) * 100))
      : 0;
  const totalMemory = os.totalmem();
  const freeMemory = os.freemem();
  const memoryUsage = process.memoryUsage();
  const disk = await readDisk(os.homedir());

  return {
    timestamp: new Date().toISOString(),
    platform: process.platform,
    arch: process.arch,
    node: process.version,
    uptimeSeconds: os.uptime(),
    cpu: {
      usage: Math.round(usage * 10) / 10,
      cores: os.cpus().length,
      model: os.cpus()[0]?.model ?? "unknown",
      loadavg: os.loadavg(),
    },
    memory: {
      totalBytes: totalMemory,
      freeBytes: freeMemory,
      usedBytes: Math.max(0, totalMemory - freeMemory),
    },
    process: {
      rssBytes: memoryUsage.rss,
      heapUsedBytes: memoryUsage.heapUsed,
      heapTotalBytes: memoryUsage.heapTotal,
      uptimeSeconds: process.uptime(),
    },
    disk,
  };
}
