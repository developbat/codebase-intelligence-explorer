import { useEffect, useMemo, useRef, useState } from "react";
import { CornerDownLeft, FileCode2, Search, Terminal, X } from "lucide-react";

import type { CodeSearchResult } from "../../../shared/types";
import type { LspLocation } from "../../../shared/lsp";
import { useI18n } from "../i18n";

export type QuickOpenMode = "files" | "commands" | "search" | "locations";

export interface QuickOpenCommand {
  id: string;
  label: string;
  hint?: string;
  run: () => void;
}

interface QuickOpenProps {
  open: QuickOpenMode | null;
  files: string[];
  commands: QuickOpenCommand[];
  locations: LspLocation[];
  onClose: () => void;
  onOpenFile: (filePath: string, line?: number, character?: number) => void;
  onSearch: (query: string) => Promise<CodeSearchResult[]>;
}

interface Row {
  key: string;
  label: string;
  detail?: string;
  hint?: string;
  run: () => void;
}

function fuzzyScore(value: string, query: string): number {
  if (!query) return 1;
  const haystack = value.toLowerCase();
  const needle = query.toLowerCase();
  const direct = haystack.indexOf(needle);
  if (direct >= 0) return 100 - direct;
  let score = 0;
  let index = 0;
  for (const char of needle) {
    const found = haystack.indexOf(char, index);
    if (found < 0) return 0;
    score += Math.max(1, 8 - (found - index));
    index = found + 1;
  }
  return score;
}

export function QuickOpen({
  open,
  files,
  commands,
  locations,
  onClose,
  onOpenFile,
  onSearch,
}: QuickOpenProps) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const [searchRows, setSearchRows] = useState<CodeSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const generationRef = useRef(0);

  useEffect(() => {
    setQuery("");
    setIndex(0);
    setSearchRows([]);
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (open !== "search") return;
    const term = query.trim();
    if (term.length < 2) {
      setSearchRows([]);
      setSearching(false);
      return;
    }
    const generation = ++generationRef.current;
    setSearching(true);
    const timer = window.setTimeout(() => {
      void onSearch(term)
        .then((results) => {
          if (generation === generationRef.current) setSearchRows(results);
        })
        .catch(() => {
          if (generation === generationRef.current) setSearchRows([]);
        })
        .finally(() => {
          if (generation === generationRef.current) setSearching(false);
        });
    }, 240);
    return () => window.clearTimeout(timer);
  }, [open, query, onSearch]);

  const rows = useMemo<Row[]>(() => {
    if (open === "commands") {
      return commands
        .map((command) => ({
          command,
          score: fuzzyScore(command.label, query),
        }))
        .filter((item) => item.score > 0)
        .sort((left, right) => right.score - left.score)
        .slice(0, 40)
        .map(({ command }) => ({
          key: command.id,
          label: command.label,
          hint: command.hint,
          run: command.run,
        }));
    }
    if (open === "locations") {
      return locations
        .map((location) => ({
          location,
          score: fuzzyScore(
            `${location.filePath}:${location.line}`,
            query,
          ),
        }))
        .filter((item) => item.score > 0)
        .sort((left, right) => right.score - left.score)
        .slice(0, 60)
        .map(({ location }) => ({
          key: `${location.filePath}:${location.line}:${location.character}`,
          label: location.filePath.split("/").pop() ?? location.filePath,
          detail: `${location.filePath}:${location.line}:${location.character}`,
          run: () =>
            onOpenFile(location.filePath, location.line, location.character),
        }));
    }
    if (open === "search") {
      return searchRows.map((result) => ({
        key: result.nodeId,
        label: result.label || result.filePath || t("Result"),
        detail: result.filePath
          ? `${result.filePath}${result.startLine ? `:${result.startLine}` : ""}`
          : undefined,
        hint: result.snippet?.split("\n")[0]?.trim().slice(0, 90),
        run: () =>
          result.filePath
            ? onOpenFile(result.filePath, result.startLine, 1)
            : undefined,
      }));
    }
    return files
      .map((file) => ({ file, score: fuzzyScore(file, query) }))
      .filter((item) => item.score > 0)
      .sort((left, right) => right.score - left.score || left.file.length - right.file.length)
      .slice(0, 60)
      .map(({ file }) => ({
        key: file,
        label: file.split("/").pop() ?? file,
        detail: file.includes("/") ? file.slice(0, file.lastIndexOf("/")) : undefined,
        run: () => onOpenFile(file),
      }));
  }, [commands, files, locations, onOpenFile, open, query, searchRows, t]);

  if (!open) return null;

  const active = Math.min(index, Math.max(0, rows.length - 1));
  const title =
    open === "commands"
      ? t("Command palette")
      : open === "search"
        ? t("Search in project")
        : open === "locations"
          ? t("Locations")
          : t("Open file");
  const placeholder =
    open === "commands"
      ? t("Type a command…")
      : open === "search"
        ? t("Search symbols and text…")
        : open === "locations"
          ? t("Filter locations…")
          : t("Type a file name…");

  function commit(row: Row | undefined) {
    if (!row) return;
    onClose();
    row.run();
  }

  return (
    <div className="quick-open-backdrop" onMouseDown={onClose}>
      <div
        className="quick-open"
        role="dialog"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="quick-open-input">
          {open === "commands" ? <Terminal size={14} /> : <Search size={14} />}
          <input
            ref={inputRef}
            value={query}
            placeholder={placeholder}
            onChange={(event) => {
              setQuery(event.target.value);
              setIndex(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                onClose();
                return;
              }
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setIndex((current) => Math.min(rows.length - 1, current + 1));
                return;
              }
              if (event.key === "ArrowUp") {
                event.preventDefault();
                setIndex((current) => Math.max(0, current - 1));
                return;
              }
              if (event.key === "Enter") {
                event.preventDefault();
                commit(rows[active]);
              }
            }}
          />
          <span className="quick-open-mode">{title}</span>
          <button className="quick-open-close" onClick={onClose} aria-label={t("Close")}>
            <X size={12} />
          </button>
        </div>
        <div className="quick-open-list">
          {rows.length === 0 ? (
            <div className="quick-open-empty">
              {open === "search" && searching
                ? t("Searching…")
                : t("No matching results.")}
            </div>
          ) : (
            rows.map((row, rowIndex) => (
              <button
                key={row.key}
                className={`quick-open-row ${rowIndex === active ? "is-active" : ""}`}
                onMouseEnter={() => setIndex(rowIndex)}
                onClick={() => commit(row)}
              >
                <FileCode2 size={12} className="quick-open-icon" />
                <span className="quick-open-label">{row.label}</span>
                {row.detail ? <span className="quick-open-detail">{row.detail}</span> : null}
                {row.hint ? <span className="quick-open-hint">{row.hint}</span> : null}
                <span className="quick-open-enter">
                  <CornerDownLeft size={10} />
                </span>
              </button>
            ))
          )}
        </div>
        <div className="quick-open-foot">
          <span>↑↓ {t("Navigate")}</span>
          <span>↵ {t("Open")}</span>
          <span>Esc {t("Close")}</span>
        </div>
      </div>
    </div>
  );
}
