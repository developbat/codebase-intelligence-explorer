import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bell,
  ChevronDown,
  ChevronRight,
  Copy,
  FileJson,
  ListChecks,
  ListTodo,
  Loader2,
  Play,
  Search,
  StickyNote,
  Table2,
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
import { DataStudio } from "./DataStudio";
import { ListStudio } from "./ListStudio";
import { NotesTool, RemindersTool, TodoTool } from "./ProjectTools";
import { ToolResultView } from "./ToolResult";

const GROUPS: BuiltinToolGroup[] = [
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

const INDIVIDUAL_PRODUCTIVITY = new Set([
  "todo.add",
  "todo.list",
  "todo.toggle",
  "notes.add",
  "notes.list",
  "reminder.add",
  "reminder.list",
]);

const SPECIALS = [
  { id: "data", name: "Veri Stüdyosu", description: "Tablo, istatistik, grafik", icon: Table2 },
  { id: "list", name: "Liste Stüdyosu", description: "Metinden düzenlenebilir liste", icon: ListChecks },
  { id: "todo", name: "Todo", description: "Ekle, tamamla, sil", icon: ListTodo },
  { id: "notes", name: "Notlar", description: "Proje notları", icon: StickyNote },
  { id: "reminders", name: "Hatırlatmalar", description: "Tarihli hatırlatmalar", icon: Bell },
];

export function ToolsStudio({ analysis }: { analysis: AnalysisResult | null }) {
  const { t } = useI18n();
  const [tools, setTools] = useState<BuiltinToolSpec[]>([]);
  const [selected, setSelected] = useState("data");
  const [search, setSearch] = useState("");
  const [input, setInput] = useState("");
  const [result, setResult] = useState<BuiltinResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<BuiltinToolGroup>>(
    () => new Set(GROUPS),
  );

  useEffect(() => {
    let active = true;
    void api.builtinTools
      .list()
      .then((response) => {
        if (active) setTools(response.tools);
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : String(requestError));
      });
    return () => {
      active = false;
    };
  }, []);

  const needle = search.trim().toLocaleLowerCase("tr-TR");
  const matches = (text: string) =>
    !needle || text.toLocaleLowerCase("tr-TR").includes(needle);

  const catalog = useMemo(
    () => tools.filter((tool) => !INDIVIDUAL_PRODUCTIVITY.has(tool.id)),
    [tools],
  );
  const active = catalog.find((tool) => tool.id === selected);

  useEffect(() => {
    if (!active) return;
    setInput(active.example ?? "");
    setResult(null);
    setError(null);
  }, [active]);

  function selectSpecial(id: string) {
    setSelected(id);
    setResult(null);
    setError(null);
  }

  function selectCatalog(tool: BuiltinToolSpec) {
    setSelected(tool.id);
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

  const visibleSpecials = SPECIALS.filter(
    (item) => matches(item.name) || matches(item.description),
  );
  const visibleGroups = GROUPS.map((group) => ({
    group,
    tools: catalog.filter((tool) => tool.group === group && (matches(tool.name) || matches(tool.id) || matches(tool.description))),
  })).filter((entry) => entry.tools.length > 0);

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
              "Each tool is a small working app. Pick one from the left; the agent uses the same tools behind the scenes.",
            )}
          </p>
        </div>
        <span className="tools-studio-badge">
          <Table2 size={11} /> {t("Local · no model call")}
        </span>
      </header>

      <div className="tools-studio-body">
        <aside className="tools-sidebar">
          <div className="tools-search">
            <Search size={11} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t("Search tools…")}
            />
          </div>
          <nav className="tools-nav">
            <div className="tools-nav-head">{t("Studios")}</div>
            {visibleSpecials.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  className={`tools-nav-item${selected === item.id ? " is-active" : ""}`}
                  onClick={() => selectSpecial(item.id)}
                >
                  <Icon size={11} />
                  <span>{item.name}</span>
                </button>
              );
            })}
            {visibleGroups.map((entry) => {
              const expanded = search.trim().length > 0 || !collapsedGroups.has(entry.group);
              return (
                <div key={entry.group} className="tools-nav-group">
                  <button
                    className="tools-nav-group-toggle"
                    onClick={() =>
                      setCollapsedGroups((current) => {
                        const next = new Set(current);
                        if (next.has(entry.group)) next.delete(entry.group);
                        else next.add(entry.group);
                        return next;
                      })
                    }
                  >
                    <span>{GROUP_LABEL[entry.group]}</span>
                    {expanded ? <ChevronDown size={10} /> : <ChevronRight size={10} />}
                  </button>
                  {expanded
                    ? entry.tools.map((tool) => (
                        <button
                          key={tool.id}
                          className={`tools-nav-item${selected === tool.id ? " is-active" : ""}`}
                          onClick={() => selectCatalog(tool)}
                          title={tool.description}
                        >
                          <span>{tool.name}</span>
                        </button>
                      ))
                    : null}
                </div>
              );
            })}
          </nav>
        </aside>

        <main className="tools-main">
          {selected === "data" ? (
            <DataStudio analysis={analysis} />
          ) : selected === "list" ? (
            <ListStudio analysis={analysis} />
          ) : selected === "todo" ? (
            <TodoTool analysis={analysis} />
          ) : selected === "notes" ? (
            <NotesTool analysis={analysis} />
          ) : selected === "reminders" ? (
            <RemindersTool analysis={analysis} />
          ) : active ? (
            <>
              <div className="tool-card-head">
                <div>
                  <strong>{active.name}</strong>
                  <p>{active.description}</p>
                  {active.id.startsWith("date.") ? (
                    <small className="tool-help">
                      {active.id === "date.add"
                        ? t("JSON: {\"date\":\"2026-12-03\",\"days\":10}. Positive days add, negative days subtract.")
                        : t("JSON: {\"from\":\"2026-12-03\",\"to\":\"2026-12-20\"}. Returns the day difference.")}
                    </small>
                  ) : null}
                </div>
                <code>{active.id}</code>
              </div>
              {active.input !== "none" ? (
                <>
                  <div className="tool-input-head">
                    <span>{active.input === "json" ? "JSON" : t("Text")}</span>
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
                  disabled={busy}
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
        </main>
      </div>
    </div>
  );
}
