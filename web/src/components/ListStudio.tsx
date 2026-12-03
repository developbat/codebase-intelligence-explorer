import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckSquare,
  ClipboardCopy,
  Download,
  ListChecks,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { AnalysisResult } from "../api";
import { useI18n } from "../i18n";

interface ListItem {
  id: number;
  text: string;
  done: boolean;
}

function parseList(text: string): string[] {
  const raw = text
    .split(/\r?\n/)
    .flatMap((line) =>
      line.trim().includes(",") && !line.trim().startsWith("-")
        ? line.split(",")
        : line.split(";").length > 1
          ? line.split(";")
          : [line],
    )
    .map((line) =>
      line
        .replace(/^\s*[-*]\s*(?:\[[ xX]\]\s*)?/, "")
        .replace(/^\s*\d+[.)]\s*/, "")
        .trim(),
    )
    .filter(Boolean);
  return [...new Set(raw)];
}

function download(name: string, mime: string, text: string) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function ListStudio({ analysis }: { analysis: AnalysisResult | null }) {
  const { t } = useI18n();
  const storageKey = `cie:list-studio:${analysis?.id ?? "global"}`;
  const nextIdRef = useRef(1);
  const [items, setItems] = useState<ListItem[]>([]);
  const [raw, setRaw] = useState("");
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    nextIdRef.current = 1;
    let loaded = false;
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        const parsed = JSON.parse(stored) as ListItem[];
        if (Array.isArray(parsed)) {
          setItems(parsed);
          nextIdRef.current = Math.max(...parsed.map((item) => item.id), 0) + 1;
          loaded = true;
        }
      }
    } catch {
      // ignore a broken saved list
    }
    if (!loaded) setItems([]);
  }, [storageKey]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(items));
      } catch {
        // storage may be unavailable
      }
    }, 200);
    return () => window.clearTimeout(timer);
  }, [items, storageKey]);

  const stats = useMemo(() => {
    const done = items.filter((item) => item.done).length;
    return { total: items.length, done, remaining: items.length - done };
  }, [items]);

  function addItem() {
    const text = draft.trim();
    if (!text) return;
    const id = nextIdRef.current;
    nextIdRef.current += 1;
    setItems((current) => [...current, { id, text, done: false }]);
    setDraft("");
  }

  function buildList() {
    const parsed = parseList(raw);
    if (parsed.length === 0) {
      setStatus(t("Could not read a list from this text."));
      return;
    }
    const next = parsed.map((text, index) => ({
      id: index + 1,
      text,
      done: false,
    }));
    nextIdRef.current = next.length + 1;
    setItems(next);
    setStatus(`${parsed.length} ${t("items")}`);
    setRaw("");
  }

  function move(index: number, direction: -1 | 1) {
    setItems((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  }

  async function copyMarkdown() {
    const lines = items.map((item) => `- [${item.done ? "x" : " "}] ${item.text}`);
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setStatus(t("Markdown list copied."));
    } catch {
      setStatus(t("Clipboard is unavailable."));
    }
  }

  return (
    <div className="list-studio">
      <div className="list-input-card">
        <div className="list-input-head">
          <ListChecks size={13} />
          <strong>{t("Turn text into an editable list")}</strong>
          <span>{t("One item per line, or comma/semicolon separated")}</span>
        </div>
        <textarea
          value={raw}
          onChange={(event) => setRaw(event.target.value)}
          rows={5}
          placeholder={t("Paste a list or free text…")}
        />
        <button className="btn btn-primary" onClick={buildList}>
          <Sparkles size={11} /> {t("Build list")}
        </button>
      </div>

      <div className="list-toolbar">
        <div className="list-stats">
          <span><strong>{stats.total}</strong> {t("items")}</span>
          <span><strong>{stats.done}</strong> {t("done")}</span>
          <span><strong>{stats.remaining}</strong> {t("remaining")}</span>
        </div>
        <div className="data-actions">
          <button onClick={() => void copyMarkdown()}>
            <ClipboardCopy size={11} /> Markdown
          </button>
          <button
            onClick={() =>
              download(
                "liste.md",
                "text/markdown",
                items.map((item) => `- [${item.done ? "x" : " "}] ${item.text}`).join("\n"),
              )
            }
          >
            <Download size={11} /> .md
          </button>
          <button
            onClick={() =>
              download("liste.json", "application/json", JSON.stringify(items, null, 2))
            }
          >
            <Download size={11} /> JSON
          </button>
        </div>
      </div>

      {status ? <div className="data-status">{status}</div> : null}

      <div className="list-add">
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") addItem();
          }}
          placeholder={t("Add an item…")}
        />
        <button onClick={addItem}>
          <Plus size={11} /> {t("Add")}
        </button>
      </div>

      <div className="list-items">
        {items.length === 0 ? (
          <div className="tools-empty">
            <CheckSquare size={15} />
            {t("No items yet. Paste text or add one.")}
          </div>
        ) : (
          items.map((item, index) => (
            <div key={item.id} className={`list-item${item.done ? " is-done" : ""}`}>
              <input
                type="checkbox"
                checked={item.done}
                onChange={() =>
                  setItems((current) =>
                    current.map((entry) =>
                      entry.id === item.id ? { ...entry, done: !entry.done } : entry,
                    ),
                  )
                }
              />
              <input
                className="list-item-text"
                value={item.text}
                onChange={(event) =>
                  setItems((current) =>
                    current.map((entry) =>
                      entry.id === item.id ? { ...entry, text: event.target.value } : entry,
                    ),
                  )
                }
              />
              <div className="list-item-actions">
                <button title={t("Move up")} onClick={() => move(index, -1)}>
                  <ArrowUp size={9} />
                </button>
                <button title={t("Move down")} onClick={() => move(index, 1)}>
                  <ArrowDown size={9} />
                </button>
                <button
                  title={t("Remove")}
                  onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))}
                >
                  <Trash2 size={9} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
