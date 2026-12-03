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
import { ToolResultView } from "./ToolResult";
import { DataStudio } from "./DataStudio";
import { ListStudio } from "./ListStudio";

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

export function ToolsStudio({ analysis }: { analysis: AnalysisResult | null }) {
  const { t } = useI18n();
  const [tools, setTools] = useState<BuiltinToolSpec[]>([]);
  const [group, setGroup] = useState<BuiltinToolGroup>("Data");
  const [activeId, setActiveId] = useState("csv.table");
  const [input, setInput] = useState("");
  const [result, setResult] = useState<BuiltinResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"data" | "list" | "catalog">("data");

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

      <div className="tools-modes">
        <button className={mode === "data" ? "is-active" : ""} onClick={() => setMode("data")}>
          <Table2 size={11} /> {t("Data Studio")}
        </button>
        <button className={mode === "list" ? "is-active" : ""} onClick={() => setMode("list")}>
          <ListTodo size={11} /> {t("List Studio")}
        </button>
        <button className={mode === "catalog" ? "is-active" : ""} onClick={() => setMode("catalog")}>
          <Wrench size={11} /> {t("Tool catalog")}
        </button>
      </div>

      {mode === "data" ? (
        <DataStudio analysis={analysis} />
      ) : mode === "list" ? (
        <ListStudio analysis={analysis} />
      ) : (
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
      )}
    </div>
  );
}
