import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Clock3,
  Cpu,
  HardDrive,
  MemoryStick,
  Monitor,
  RefreshCw,
  Server,
} from "lucide-react";

import type { SystemStats } from "../../../shared/system";
import { api } from "../api";
import { useI18n } from "../i18n";

const REFRESH_MS = 2_000;
const HISTORY = 60;

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / 1024 ** index;
  return `${value >= 10 || index === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[index]}`;
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0m";
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3_600);
  const minutes = Math.floor((seconds % 3_600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function Sparkline({ values, max }: { values: number[]; max: number }) {
  const safeMax = Math.max(1, max);
  const points =
    values.length > 1
      ? values
          .map((value, index) => {
            const x = (index / (values.length - 1)) * 100;
            const y = 30 - (Math.max(0, Math.min(safeMax, value)) / safeMax) * 26 - 2;
            return `${x.toFixed(2)},${y.toFixed(2)}`;
          })
          .join(" ")
      : "";
  return (
    <svg className="system-spark" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true">
      {points ? <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.4" /> : null}
    </svg>
  );
}

function Meter({ value }: { value: number }) {
  return (
    <div className="system-meter">
      <span style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function SystemMonitor() {
  const { t } = useI18n();
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [cpuHistory, setCpuHistory] = useState<number[]>([]);
  const [memoryHistory, setMemoryHistory] = useState<number[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (document.hidden) return;
    setBusy(true);
    try {
      const next = await api.systemStats();
      setStats(next);
      setError("");
      const memoryPercent =
        next.memory.totalBytes > 0
          ? (next.memory.usedBytes / next.memory.totalBytes) * 100
          : 0;
      setCpuHistory((current) => [...current.slice(-(HISTORY - 1)), next.cpu.usage]);
      setMemoryHistory((current) => [...current.slice(-(HISTORY - 1)), memoryPercent]);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("System stats unavailable."));
    } finally {
      setBusy(false);
    }
  }, [t]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [refresh]);

  if (!stats) {
    return (
      <div className="system-monitor">
        <div className="system-monitor-empty">
          <Monitor size={18} />
          <span>{error || t("Reading system stats…")}</span>
          <button className="ghost-button" onClick={() => void refresh()} disabled={busy}>
            <RefreshCw size={11} /> {t("Refresh")}
          </button>
        </div>
      </div>
    );
  }

  const memoryPercent =
    stats.memory.totalBytes > 0 ? (stats.memory.usedBytes / stats.memory.totalBytes) * 100 : 0;
  const diskPercent =
    stats.disk.totalBytes > 0
      ? ((stats.disk.totalBytes - stats.disk.freeBytes) / stats.disk.totalBytes) * 100
      : 0;
  const heapPercent =
    stats.process.heapTotalBytes > 0
      ? (stats.process.heapUsedBytes / stats.process.heapTotalBytes) * 100
      : 0;

  return (
    <div className="system-monitor">
      <header className="system-monitor-head">
        <div>
          <span className="system-monitor-title">
            <Monitor size={12} /> {t("System")}
          </span>
          <small>
            {t("Live stats refresh every {seconds}s on this device.", {
              seconds: REFRESH_MS / 1000,
            })}
          </small>
        </div>
        <button className="ghost-button" onClick={() => void refresh()} disabled={busy}>
          <RefreshCw size={11} className={busy ? "spin" : ""} /> {t("Refresh")}
        </button>
      </header>

      {error ? <div className="system-monitor-error">{error}</div> : null}

      <div className="system-grid">
        <section className="system-card">
          <div className="system-card-head">
            <Cpu size={11} /> CPU
          </div>
          <div className="system-value">
            {stats.cpu.usage.toFixed(0)}
            <span>%</span>
          </div>
          <Meter value={stats.cpu.usage} />
          <div className="system-sub">
            {stats.cpu.cores} {t("cores")} · {t("Load")} {stats.cpu.loadavg.map((value) => value.toFixed(2)).join(" · ")}
          </div>
          <div className="system-sub is-mono" title={stats.cpu.model}>
            {stats.cpu.model}
          </div>
        </section>

        <section className="system-card">
          <div className="system-card-head">
            <MemoryStick size={11} /> {t("Memory")}
          </div>
          <div className="system-value">
            {memoryPercent.toFixed(0)}
            <span>%</span>
          </div>
          <Meter value={memoryPercent} />
          <div className="system-sub">
            {formatBytes(stats.memory.usedBytes)} {t("used")} · {formatBytes(stats.memory.freeBytes)}{" "}
            {t("free")}
          </div>
          <div className="system-sub">
            {formatBytes(stats.memory.totalBytes)} {t("total")}
          </div>
        </section>

        <section className="system-card">
          <div className="system-card-head">
            <Server size={11} /> {t("Process")}
          </div>
          <div className="system-value">
            {formatBytes(stats.process.rssBytes)}
          </div>
          <Meter value={heapPercent} />
          <div className="system-sub">
            {t("Heap")} {formatBytes(stats.process.heapUsedBytes)} /{" "}
            {formatBytes(stats.process.heapTotalBytes)}
          </div>
          <div className="system-sub">Node {stats.node}</div>
        </section>

        <section className="system-card">
          <div className="system-card-head">
            <HardDrive size={11} /> {t("Disk")}
          </div>
          <div className="system-value">
            {formatBytes(stats.disk.freeBytes)}
            <span className="system-value-note">{t("free")}</span>
          </div>
          <Meter value={diskPercent} />
          <div className="system-sub">
            {formatBytes(stats.disk.totalBytes)} {t("total")}
          </div>
          <div className="system-sub is-mono" title={stats.disk.path}>
            {stats.disk.path}
          </div>
        </section>

        <section className="system-card">
          <div className="system-card-head">
            <Clock3 size={11} /> {t("Uptime")}
          </div>
          <div className="system-value">{formatDuration(stats.uptimeSeconds)}</div>
          <div className="system-sub">
            {t("Server")} {formatDuration(stats.process.uptimeSeconds)} · {stats.platform} · {stats.arch}
          </div>
          <div className="system-sub">
            {t("Last update")} {new Date(stats.timestamp).toLocaleTimeString()}
          </div>
        </section>

        <section className="system-card">
          <div className="system-card-head">
            <Activity size={11} /> {t("Trend")}
          </div>
          <div className="system-trend-row">
            <span>CPU</span>
            <Sparkline values={cpuHistory} max={100} />
          </div>
          <div className="system-trend-row">
            <span>RAM</span>
            <Sparkline values={memoryHistory} max={100} />
          </div>
          <div className="system-sub">{t("Last {count} samples", { count: Math.max(cpuHistory.length, 0) })}</div>
        </section>
      </div>
    </div>
  );
}
