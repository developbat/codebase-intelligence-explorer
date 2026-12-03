export interface SystemCpuStats {
  /** 0-100. First sample can be 0 until the next tick. */
  usage: number;
  cores: number;
  model: string;
  loadavg: number[];
}

export interface SystemMemoryStats {
  totalBytes: number;
  freeBytes: number;
  usedBytes: number;
}

export interface SystemProcessStats {
  rssBytes: number;
  heapUsedBytes: number;
  heapTotalBytes: number;
  uptimeSeconds: number;
}

export interface SystemDiskStats {
  path: string;
  totalBytes: number;
  freeBytes: number;
}

export interface SystemStats {
  timestamp: string;
  platform: string;
  arch: string;
  node: string;
  /** System uptime from os.uptime(), not the app process uptime. */
  uptimeSeconds: number;
  cpu: SystemCpuStats;
  memory: SystemMemoryStats;
  process: SystemProcessStats;
  disk: SystemDiskStats;
}
