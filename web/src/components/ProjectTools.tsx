import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  CheckSquare,
  ListTodo,
  Plus,
  StickyNote,
  Trash2,
} from "lucide-react";
import type { AnalysisResult } from "../api";
import { api } from "../api";
import { useI18n } from "../i18n";

type ListKind = "todo" | "notes" | "reminders";

function useProjectList(kind: ListKind, analysis: AnalysisResult | null) {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [status, setStatus] = useState("");
  const hydrated = useRef(false);

  useEffect(() => {
    let active = true;
    hydrated.current = false;
    if (!analysis) {
      setItems([]);
      return () => {
        active = false;
      };
    }
    void api.projectLists
      .load(analysis.id, kind)
      .then((response) => {
        if (!active) return;
        setItems(Array.isArray(response.items) ? response.items : []);
        hydrated.current = true;
      })
      .catch((error: unknown) => {
        if (!active) return;
        setItems([]);
        hydrated.current = true;
        setStatus(error instanceof Error ? error.message : String(error));
      });
    return () => {
      active = false;
    };
  }, [analysis, kind]);

  useEffect(() => {
    if (!analysis || !hydrated.current) return;
    const timer = window.setTimeout(() => {
      void api.projectLists
        .save(analysis.id, kind, items)
        .catch((error: unknown) =>
          setStatus(error instanceof Error ? error.message : String(error)),
        );
    }, 300);
    return () => window.clearTimeout(timer);
  }, [analysis, items, kind]);

  return { items, setItems, status };
}

function NoProject({ label }: { label: string }) {
  const { t } = useI18n();
  return <div className="tools-empty">{t("Open a project to use {tool}.", { tool: label })}</div>;
}

export function TodoTool({ analysis }: { analysis: AnalysisResult | null }) {
  const { t } = useI18n();
  const { items, setItems, status } = useProjectList("todo", analysis);
  const [draft, setDraft] = useState("");

  const todos = items as Array<{ id: string; title: string; done?: boolean; createdAt?: string }>;
  const stats = useMemo(() => {
    const done = todos.filter((item) => item.done).length;
    return { total: todos.length, done, remaining: todos.length - done };
  }, [todos]);

  function add() {
    const title = draft.trim();
    if (!title) return;
    setItems((current) => [
      ...current,
      { id: `todo-${crypto.randomUUID()}`, title, done: false, createdAt: new Date().toISOString() },
    ]);
    setDraft("");
  }

  if (!analysis) return <NoProject label={t("Todo")} />;

  return (
    <div className="project-tool">
      <header className="project-tool-head">
        <div>
          <span className="project-tool-title"><ListTodo size={14} /> {t("Todo")}</span>
          <p>{t("Add, complete and remove the project's todos. The agent uses the same file.")}</p>
        </div>
        <div className="project-tool-stats">
          <span><strong>{stats.total}</strong> {t("items")}</span>
          <span><strong>{stats.done}</strong> {t("done")}</span>
          <span><strong>{stats.remaining}</strong> {t("remaining")}</span>
        </div>
      </header>
      <div className="project-add">
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") add();
          }}
          placeholder={t("Add a todo…")}
        />
        <button className="btn btn-primary" onClick={add}>
          <Plus size={11} /> {t("Add")}
        </button>
      </div>
      {status ? <div className="data-status">{status}</div> : null}
      <div className="project-items">
        {todos.length === 0 ? (
          <div className="tools-empty"><CheckSquare size={15} /> {t("No todos yet.")}</div>
        ) : (
          todos.map((item) => (
            <div key={item.id} className={`project-item${item.done ? " is-done" : ""}`}>
              <input
                type="checkbox"
                checked={item.done === true}
                onChange={() =>
                  setItems((current) =>
                    current.map((entry) =>
                      entry.id === item.id ? { ...entry, done: !entry.done } : entry,
                    ),
                  )
                }
              />
              <input
                className="project-item-text"
                value={item.title}
                onChange={(event) =>
                  setItems((current) =>
                    current.map((entry) =>
                      entry.id === item.id ? { ...entry, title: event.target.value } : entry,
                    ),
                  )
                }
              />
              <button
                className="project-item-remove"
                title={t("Remove")}
                onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))}
              >
                <Trash2 size={10} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function NotesTool({ analysis }: { analysis: AnalysisResult | null }) {
  const { t } = useI18n();
  const { items, setItems, status } = useProjectList("notes", analysis);
  const [draft, setDraft] = useState("");

  const notes = items as Array<{ id: string; text: string; createdAt?: string }>;

  function add() {
    const text = draft.trim();
    if (!text) return;
    setItems((current) => [
      ...current,
      { id: `note-${crypto.randomUUID()}`, text, createdAt: new Date().toISOString() },
    ]);
    setDraft("");
  }

  if (!analysis) return <NoProject label={t("Notes")} />;

  return (
    <div className="project-tool">
      <header className="project-tool-head">
        <div>
          <span className="project-tool-title"><StickyNote size={14} /> {t("Notes")}</span>
          <p>{t("Keep short project notes. The agent can read the same notes.")}</p>
        </div>
        <div className="project-tool-stats">
          <span><strong>{notes.length}</strong> {t("notes")}</span>
        </div>
      </header>
      <div className="project-add project-add-column">
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          rows={3}
          placeholder={t("Write a note…")}
        />
        <button className="btn btn-primary" onClick={add}>
          <Plus size={11} /> {t("Add note")}
        </button>
      </div>
      {status ? <div className="data-status">{status}</div> : null}
      <div className="project-items">
        {notes.length === 0 ? (
          <div className="tools-empty"><StickyNote size={15} /> {t("No notes yet.")}</div>
        ) : (
          notes.map((item) => (
            <div key={item.id} className="project-note">
              <textarea
                value={item.text}
                onChange={(event) =>
                  setItems((current) =>
                    current.map((entry) =>
                      entry.id === item.id ? { ...entry, text: event.target.value } : entry,
                    ),
                  )
                }
                rows={3}
              />
              <div className="project-note-foot">
                <small>
                  {item.createdAt ? new Date(String(item.createdAt)).toLocaleString() : ""}
                </small>
                <button
                  className="project-item-remove"
                  title={t("Remove")}
                  onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))}
                >
                  <Trash2 size={10} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function RemindersTool({ analysis }: { analysis: AnalysisResult | null }) {
  const { t } = useI18n();
  const { items, setItems, status } = useProjectList("reminders", analysis);
  const [draft, setDraft] = useState("");
  const [at, setAt] = useState("");

  const reminders = items as Array<{
    id: string;
    text: string;
    at?: string;
    done?: boolean;
    createdAt?: string;
  }>;

  function add() {
    const text = draft.trim();
    if (!text) return;
    setItems((current) => [
      ...current,
      {
        id: `rem-${crypto.randomUUID()}`,
        text,
        at: at || new Date().toISOString().slice(0, 16),
        done: false,
        createdAt: new Date().toISOString(),
      },
    ]);
    setDraft("");
    setAt("");
  }

  if (!analysis) return <NoProject label={t("Reminders")} />;

  return (
    <div className="project-tool">
      <header className="project-tool-head">
        <div>
          <span className="project-tool-title"><Bell size={14} /> {t("Reminders")}</span>
          <p>{t("Time-based reminders stored in the project. The agent can read them.")}</p>
        </div>
        <div className="project-tool-stats">
          <span><strong>{reminders.length}</strong> {t("items")}</span>
        </div>
      </header>
      <div className="project-add">
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") add();
          }}
          placeholder={t("Remind me to…")}
        />
        <input
          className="project-date"
          type="datetime-local"
          value={at}
          onChange={(event) => setAt(event.target.value)}
        />
        <button className="btn btn-primary" onClick={add}>
          <Plus size={11} /> {t("Add")}
        </button>
      </div>
      {status ? <div className="data-status">{status}</div> : null}
      <div className="project-items">
        {reminders.length === 0 ? (
          <div className="tools-empty"><Bell size={15} /> {t("No reminders yet.")}</div>
        ) : (
          reminders.map((item) => (
            <div key={item.id} className={`project-item${item.done ? " is-done" : ""}`}>
              <input
                type="checkbox"
                checked={item.done === true}
                onChange={() =>
                  setItems((current) =>
                    current.map((entry) =>
                      entry.id === item.id ? { ...entry, done: !entry.done } : entry,
                    ),
                  )
                }
              />
              <div className="project-reminder-body">
                <input
                  className="project-item-text"
                  value={item.text}
                  onChange={(event) =>
                    setItems((current) =>
                      current.map((entry) =>
                        entry.id === item.id ? { ...entry, text: event.target.value } : entry,
                      ),
                    )
                  }
                />
                <small>{item.at ? new Date(String(item.at)).toLocaleString() : ""}</small>
              </div>
              <button
                className="project-item-remove"
                title={t("Remove")}
                onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))}
              >
                <Trash2 size={10} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
