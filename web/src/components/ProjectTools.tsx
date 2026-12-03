import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  CalendarDays,
  Check,
  CheckSquare,
  ListTodo,
  Plus,
  StickyNote,
  Trash2,
} from "lucide-react";
import type { AnalysisResult } from "../api";
import { api } from "../api";
import { useI18n } from "../i18n";
import { CalendarPicker } from "./CalendarPicker";

type ListKind = "todo" | "notes" | "reminders";

function localDateTimeValue(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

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
  const [filter, setFilter] = useState<"all" | "open" | "done">("all");

  const todos = items as Array<{ id: string; title: string; done?: boolean; createdAt?: string }>;
  const stats = useMemo(() => {
    const done = todos.filter((item) => item.done).length;
    return {
      total: todos.length,
      done,
      remaining: todos.length - done,
      percent: todos.length > 0 ? Math.round((done / todos.length) * 100) : 0,
    };
  }, [todos]);
  const visibleTodos =
    filter === "all"
      ? todos
      : todos.filter((item) => (filter === "done" ? item.done === true : item.done !== true));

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
      <div className="todo-progress">
        <div className="todo-progress-bar">
          <span style={{ width: `${stats.percent}%` }} />
        </div>
        <span>{stats.percent}%</span>
      </div>
      <div className="todo-toolbar">
        <div className="todo-filters">
          {(["all", "open", "done"] as const).map((value) => (
            <button
              key={value}
              className={filter === value ? "is-active" : ""}
              onClick={() => setFilter(value)}
            >
              {value === "all" ? t("All") : value === "open" ? t("Open") : t("Done")}
            </button>
          ))}
        </div>
        {stats.done > 0 ? (
          <button
            className="todo-clear"
            onClick={() =>
              setItems((current) =>
                current.filter((entry) => (entry as { done?: boolean }).done !== true),
              )
            }
          >
            {t("Clear completed")}
          </button>
        ) : null}
      </div>
      {status ? <div className="data-status">{status}</div> : null}
      <div className="project-items">
        {visibleTodos.length === 0 ? (
          <div className="tools-empty"><CheckSquare size={15} /> {t("No todos here.")}</div>
        ) : (
          visibleTodos.map((item) => (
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

  const notes = items as Array<{ id: string; text: string; done?: boolean; createdAt?: string }>;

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
            <div key={item.id} className={`project-note${item.done ? " is-done" : ""}`}>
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
                  className={`note-done-button${item.done ? " is-done" : ""}`}
                  title={item.done ? t("Mark as open") : t("Mark as done")}
                  onClick={() =>
                    setItems((current) =>
                      current.map((entry) =>
                        entry.id === item.id ? { ...entry, done: !entry.done } : entry,
                      ),
                    )
                  }
                >
                  <Check size={10} /> {item.done ? t("Done") : t("Mark done")}
                </button>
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
  const { t, locale } = useI18n();
  const { items, setItems, status } = useProjectList("reminders", analysis);
  const [draft, setDraft] = useState("");
  const [at, setAt] = useState(() => localDateTimeValue());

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

  function selectDate(date: string) {
    if (!date) return;
    const time = at.slice(11, 16) || "09:00";
    setAt(`${date}T${time}`);
  }

  function changeTime(time: string) {
    if (!time) return;
    const date = at.slice(0, 10) || localDateTimeValue().slice(0, 10);
    setAt(`${date}T${time}`);
  }

  const sortedReminders = useMemo(
    () =>
      [...reminders].sort((left, right) => {
        if (!left.at && !right.at) return 0;
        if (!left.at) return 1;
        if (!right.at) return -1;
        return left.at.localeCompare(right.at);
      }),
    [reminders],
  );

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
      <div className="reminder-layout">
        <div className="reminder-compose">
          <div className="project-add project-add-column">
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") add();
              }}
              placeholder={t("Remind me to…")}
            />
            <div className="reminder-time-row">
              <span>
                <CalendarDays size={12} /> {t("Date")}
              </span>
              <input
                className="project-date"
                type="date"
                value={at.slice(0, 10)}
                onChange={(event) => selectDate(event.target.value)}
              />
              <input
                className="project-date"
                type="time"
                value={at.slice(11, 16)}
                onChange={(event) => changeTime(event.target.value)}
              />
            </div>
            <button className="btn btn-primary" onClick={add}>
              <Plus size={11} /> {t("Add reminder")}
            </button>
          </div>
          <CalendarPicker
            value={at}
            markedDates={reminders
              .map((item) => item.at?.slice(0, 10))
              .filter((value): value is string => Boolean(value))}
            onSelect={selectDate}
            locale={locale}
          />
        </div>
        <div className="reminder-list">
          {status ? <div className="data-status">{status}</div> : null}
          {reminders.length === 0 ? (
            <div className="tools-empty"><Bell size={15} /> {t("No reminders yet.")}</div>
          ) : (
            sortedReminders.map((item) => {
              const date = item.at ? new Date(item.at) : null;
              const overdue = Boolean(
                date && !item.done && date.getTime() < Date.now(),
              );
              return (
                <div
                  key={item.id}
                  className={`reminder-card${item.done ? " is-done" : ""}${
                    overdue ? " is-overdue" : ""
                  }`}
                >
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
                  <div className="reminder-card-body">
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
                    <small className={overdue ? "is-overdue" : ""}>
                      {date
                        ? date.toLocaleString(locale, {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : ""}
                      {overdue ? ` · ${t("overdue")}` : ""}
                    </small>
                  </div>
                  <button
                    className="project-item-remove"
                    title={t("Remove")}
                    onClick={() =>
                      setItems((current) => current.filter((entry) => entry.id !== item.id))
                    }
                  >
                    <Trash2 size={10} />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
