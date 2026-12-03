import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Braces,
  CalendarDays,
  Code2,
  Copy,
  FileJson,
  ListTodo,
  Loader2,
  Play,
  Ruler,
  Sparkles,
  StickyNote,
  Table2,
  Type,
  Wrench,
} from "lucide-react";
import type { AnalysisResult } from "../api";
import { api } from "../api";
import type {
  BuiltinResult,
  BuiltinToolGroup,
  BuiltinToolSpec,
} from "../../../shared/builtinTools";
import { useI18n } from "../i18n";
import { MarkdownText } from "./MarkdownText";

const GROUPS: BuiltinToolGroup[] = [
  "Productivity",
  "Data",
  "Text",
  "Development",
  "Project Management",
  "Utilities",
];

const GROUP_LABEL: Record<BuiltinToolGroup, string> = {
  Productivity: "Üretkenlik",
  Data: "Veri",
  Text: "Metin",
  Development: "Geliştirme",
  "Project Management": "Proje Yönetimi",
  Utilities: "Yardımcılar",
};

const GROUP_ICON: Record<BuiltinToolGroup, typeof Wrench> = {
  Productivity: ListTodo,
  Data: Table2,
  Text: Type,
  Development: Code2,
  "Project Management": BarChart3,
  Utilities: Ruler,
};

function ToolTable({ result }: { result: Extract<BuiltinResult, { kind: "table" }> }) {
  return (
    <div className="tool-result">
      <div className="tool-result-head">
        <Table2 size={13} />
        <strong>{result.title ?? "Tablo"}</strong>
        <span>{result.rows.length} satır</span>
      </div>
      <div className="tool-table-wrap">
        <table>
          <thead>
            <tr>
              {result.columns.map((column) => (
                <th key={column}>{column}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {result.rows.slice(0, 200).map((row, rowIndex) => (
              <tr key={rowIndex}>
                {result.columns.map((column, columnIndex) => (
                  <td key={column}>{String(row[columnIndex] ?? "")}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ToolChart({ result }: { result: Extract<BuiltinResult, { kind: "chart" }> }) {
  const colors = ["#6ea8fe", "#3ddc97", "#ffb86b", "#ff6b6b", "#c084fc"];
  const width = 760;
  const height = 300;
  const pad = { top: 28, right: 18, bottom: 54, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const values = result.series.flatMap((series) => series.values);
  const max = Math.max(1, ...values);
  const stepX = result.labels.length > 0 ? plotW / result.labels.length : plotW;
  const y = (value: number) => pad.top + plotH - (Math.max(0, value) / max) * plotH;
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  return (
    <div className="tool-result">
      <div className="tool-result-head">
        <BarChart3 size={13} />
        <strong>{result.title ?? (result.chart === "bar" ? "Çubuk grafik" : "Çizgi grafik")}</strong>
        <span>{result.labels.length} nokta</span>
      </div>
      <div className="tool-chart-wrap">
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={result.title ?? "Grafik"}>
          {ticks.map((tick) => {
            const value = Math.round(tick * max);
            const lineY = y(value);
            return (
              <g key={tick}>
                <line
                  x1={pad.left}
                  x2={width - pad.right}
                  y1={lineY}
                  y2={lineY}
                  stroke="rgba(148,163,184,0.14)"
                  strokeDasharray="3 4"
                />
                <text x={pad.left - 8} y={lineY + 3} textAnchor="end" className="tool-chart-tick">
                  {value}
                </text>
              </g>
            );
          })}
          {result.chart === "bar"
            ? result.labels.map((label, labelIndex) => {
                const groupW = stepX;
                const barW = Math.max(3, (groupW * 0.7) / Math.max(1, result.series.length));
                return (
                  <g key={label}>
                    {result.series.map((series, seriesIndex) => {
                      const value = series.values[labelIndex] ?? 0;
                      const barH = Math.max(0, (value / max) * plotH);
                      const x =
                        pad.left +
                        labelIndex * groupW +
                        groupW * 0.15 +
                        seriesIndex * barW;
                      return (
                        <rect
                          key={series.name}
                          x={x}
                          y={pad.top + plotH - barH}
                          width={barW}
                          height={barH}
                          rx={3}
                          fill={colors[seriesIndex % colors.length]}
                        />
                      );
                    })}
                    <text
                      x={pad.left + labelIndex * groupW + groupW / 2}
                      y={height - 22}
                      textAnchor="middle"
                      className="tool-chart-label"
                    >
                      {label.length > 12 ? `${label.slice(0, 11)}…` : label}
                    </text>
                  </g>
                );
              })
            : result.series.map((series, seriesIndex) => {
                const points = result.labels
                  .map((_, labelIndex) => {
                    const value = series.values[labelIndex] ?? 0;
                    return `${pad.left + labelIndex * stepX + stepX / 2},${y(value)}`;
                  })
                  .join(" ");
                return (
                  <g key={series.name}>
                    <polyline
                      points={points}
                      fill="none"
                      stroke={colors[seriesIndex % colors.length]}
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {result.labels.map((label, labelIndex) => (
                      <circle
                        key={label}
                        cx={pad.left + labelIndex * stepX + stepX / 2}
                        cy={y(series.values[labelIndex] ?? 0)}
                        r={3}
                        fill={colors[seriesIndex % colors.length]}
                      />
                    ))}
                  </g>
                );
              })}
          {result.chart === "line"
            ? result.labels.map((label, labelIndex) => (
                <text
                  key={label}
                  x={pad.left + labelIndex * stepX + stepX / 2}
                  y={height - 22}
                  textAnchor="middle"
                  className="tool-chart-label"
                >
                  {label.length > 12 ? `${label.slice(0, 11)}…` : label}
                </text>
              ))
            : null}
        </svg>
      </div>
      <div className="tool-chart-legend">
        {result.series.map((series, index) => (
          <span key={series.name}>
            <i style={{ background: colors[index % colors.length] }} />
            {series.name}
          </span>
        ))}
      </div>
    </div>
  );
}

export function ToolResultView({ result }: { result: BuiltinResult }) {
  if (result.kind === "table") return <ToolTable result={result} />;
  if (result.kind === "chart") return <ToolChart result={result} />;
  if (result.kind === "json") {
    return (
      <div className="tool-result">
        <div className="tool-result-head">
          <Braces size={13} />
          <strong>{result.title ?? "JSON"}</strong>
        </div>
        <pre className="tool-json">{JSON.stringify(result.value, null, 2)}</pre>
      </div>
    );
  }
  return (
    <div className="tool-result">
      <div className="tool-result-head">
        <Type size={13} />
        <strong>{result.title ?? "Sonuç"}</strong>
      </div>
      <div className="tool-text">
        <MarkdownText value={result.text} />
      </div>
    </div>
  );
}

export function ToolsStudio({ analysis }: { analysis: AnalysisResult | null }) {
  const { t } = useI18n();
  const [tools, setTools] = useState<BuiltinToolSpec[]>([]);
  const [group, setGroup] = useState<BuiltinToolGroup>("Data");
  const [activeId, setActiveId] = useState("csv.table");
  const [input, setInput] = useState("");
  const [result, setResult] = useState<BuiltinResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void api.builtinTools
      .list()
      .then((response) => {
        if (!active) return;
        setTools(response.tools);
        const first = response.tools.find((tool) => tool.id === "csv.table") ?? response.tools[0];
        if (first) {
          setActiveId(first.id);
          setGroup(first.group);
          setInput(first.example ?? "");
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(requestError instanceof Error ? requestError.message : String(requestError));
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const active = tools.find((tool) => tool.id === activeId);
  const grouped = useMemo(() => tools.filter((tool) => tool.group === group), [tools, group]);

  function selectTool(tool: BuiltinToolSpec) {
    setActiveId(tool.id);
    setInput(tool.example ?? "");
    setResult(null);
    setError(null);
  }

  async function run() {
    if (!active) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const output = await api.builtinTools.run(active.id, input, analysis?.id);
      setResult(output);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : String(requestError));
    } finally {
      setBusy(false);
    }
  }

  const needsProject = ["todo.add", "todo.list", "todo.toggle", "notes.add", "notes.list", "reminder.add", "reminder.list"].includes(active?.id ?? "");

  return (
    <div className="tools-studio">
      <header className="tools-studio-head">
        <div>
          <span className="tools-studio-title">
            <Wrench size={14} />
            {t("Ready-made tools")}
          </span>
          <p>
            {t(
              "Load data, convert it, and inspect the result as a table or chart. These tools run locally without a model call.",
            )}
          </p>
        </div>
        <span className="tools-studio-badge">
          <Sparkles size={11} /> {t("Token-free data tools")}
        </span>
      </header>

      <div className="tools-studio-body">
        <aside className="tools-sidebar">
          <div className="tools-groups">
            {GROUPS.map((item) => {
              const Icon = GROUP_ICON[item];
              return (
                <button
                  key={item}
                  className={group === item ? "is-active" : ""}
                  onClick={() => {
                    setGroup(item);
                    const first = tools.find((tool) => tool.group === item);
                    if (first) selectTool(first);
                  }}
                >
                  <Icon size={11} />
                  {GROUP_LABEL[item]}
                </button>
              );
            })}
          </div>
          <div className="tools-list">
            {grouped.map((tool) => (
              <button
                key={tool.id}
                className={tool.id === activeId ? "is-active" : ""}
                onClick={() => selectTool(tool)}
              >
                <span>{tool.name}</span>
                {!tool.implemented ? <small>{t("Soon")}</small> : null}
              </button>
            ))}
          </div>
        </aside>

        <section className="tools-main">
          {active ? (
            <>
              <div className="tool-card-head">
                <div>
                  <strong>{active.name}</strong>
                  <p>{active.description}</p>
                </div>
                <code>{active.id}</code>
              </div>
              {needsProject && !analysis ? (
                <div className="tool-warning">
                  <AlertTriangle size={12} />
                  {t("Open a project to use productivity tools.")}
                </div>
              ) : null}
              {active.input !== "none" ? (
                <>
                  <div className="tool-input-head">
                    <span>{active.input === "json" ? "JSON" : "Metin"}</span>
                    {active.example ? (
                      <button onClick={() => setInput(active.example ?? "")}>
                        <Copy size={10} /> {t("Load example")}
                      </button>
                    ) : null}
                  </div>
                  <textarea
                    className="tool-input"
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    spellCheck={false}
                    rows={9}
                    placeholder={active.example ?? (active.input === "json" ? "{ }" : "")}
                  />
                </>
              ) : null}
              <div className="tool-actions">
                <button
                  className="btn btn-primary tool-run"
                  onClick={() => void run()}
                  disabled={busy || (needsProject && !analysis)}
                >
                  {busy ? <Loader2 size={12} className="is-spinning" /> : <Play size={12} />}
                  {t("Run tool")}
                </button>
                <span>{t("No model call is used for this conversion.")}</span>
              </div>
              {error ? (
                <div className="tool-error">
                  <AlertTriangle size={12} />
                  {error}
                </div>
              ) : null}
              {result ? <ToolResultView result={result} /> : null}
            </>
          ) : (
            <div className="tools-empty">
              <FileJson size={18} />
              {t("Select a tool to start.")}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
