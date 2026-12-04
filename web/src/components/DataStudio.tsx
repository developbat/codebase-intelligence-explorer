import { useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3,
  ClipboardCopy,
  Download,
  FileSpreadsheet,
  Plus,
  Regex,
  Replace,
  Rows3,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import type { AnalysisResult } from "../api";
import { useI18n } from "../i18n";
import { ToolChart } from "./ToolResult";

interface DataRow {
  id: number;
  cells: string[];
}

type DataView = "table" | "stats" | "chart";

function splitCsv(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
    } else if (char === delimiter) {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") {
      field += char;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((item) => item.some((value) => value.trim().length > 0));
}

function parseText(text: string): { columns: string[]; rows: string[][] } | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      const value = JSON.parse(trimmed) as unknown;
      const list = Array.isArray(value) ? value : Array.isArray((value as any)?.rows) ? (value as any).rows : [];
      if (!Array.isArray(list) || list.length === 0) return null;
      if (Array.isArray(list[0])) {
        const rows = list as unknown[][];
        return {
          columns: rows[0].map((cell, index) => String(cell ?? `Column ${index + 1}`)),
          rows: rows.slice(1).map((row) => row.map((cell) => String(cell ?? ""))),
        };
      }
      const records = list as Array<Record<string, unknown>>;
      const columns = [...new Set(records.flatMap((record) => Object.keys(record)))];
      return {
        columns,
        rows: records.map((record) => columns.map((column) => String(record[column] ?? ""))),
      };
    } catch {
      return null;
    }
  }
  const delimiter = trimmed.includes("\t") ? "\t" : trimmed.split("\n")[0]?.includes(";") ? ";" : ",";
  const rows = splitCsv(trimmed, delimiter);
  if (rows.length === 0) return null;
  const [header, ...body] = rows;
  return {
    columns: header.map((cell, index) => cell.trim() || `Column ${index + 1}`),
    rows: body,
  };
}

async function parseFile(file: File): Promise<{ columns: string[]; rows: string[][] } | null> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
    const XLSX = await import("xlsx");
    const data = await file.arrayBuffer();
    const workbook = XLSX.read(data, { type: "array" });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) return null;
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" }) as unknown[][];
    if (rows.length === 0) return null;
    const [header, ...body] = rows;
    return {
      columns: header.map((cell, index) => String(cell ?? "").trim() || `Column ${index + 1}`),
      rows: body.map((row) => row.map((cell) => String(cell ?? ""))),
    };
  }
  return parseText(await file.text());
}

function csvCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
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

export function DataStudio({ analysis }: { analysis: AnalysisResult | null }) {
  const { t } = useI18n();
  const storageKey = `cie:data-studio:${analysis?.id ?? "global"}`;
  const fileRef = useRef<HTMLInputElement | null>(null);
  const nextIdRef = useRef(1);
  const [columns, setColumns] = useState<string[]>(["Name", "Age", "City"]);
  const [rows, setRows] = useState<DataRow[]>([
    { id: 1, cells: ["Alice", "30", "New York"] },
    { id: 2, cells: ["Bob", "24", "London"] },
  ]);
  const [view, setView] = useState<DataView>("table");
  const [filter, setFilter] = useState("");
  const [sort, setSort] = useState<{ column: number; dir: 1 | -1 } | null>(null);
  const [category, setCategory] = useState(0);
  const [metric, setMetric] = useState(1);
  const [chart, setChart] = useState<"bar" | "line">("bar");
  const [pasteOpen, setPasteOpen] = useState(false);
  const [paste, setPaste] = useState("");
  const [status, setStatus] = useState("");
  const [dragging, setDragging] = useState(false);
  const [regexOpen, setRegexOpen] = useState(false);
  const [regexColumn, setRegexColumn] = useState(0);
  const [regexPattern, setRegexPattern] = useState("");
  const [regexFlags, setRegexFlags] = useState("gi");
  const [regexReplacement, setRegexReplacement] = useState("");
  const [regexMode, setRegexMode] = useState<"replace" | "extract" | "remove">("replace");

  useEffect(() => {
    nextIdRef.current = 3;
    let loaded = false;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as { columns?: string[]; rows?: DataRow[] };
        if (Array.isArray(parsed.columns) && parsed.columns.length > 0) {
          setColumns(parsed.columns);
          loaded = true;
        }
        if (Array.isArray(parsed.rows) && parsed.rows.length > 0) {
          setRows(parsed.rows);
          nextIdRef.current = Math.max(...parsed.rows.map((row) => row.id), 0) + 1;
          loaded = true;
        }
      }
    } catch {
      // ignore a broken saved workspace
    }
    if (!loaded) {
      // A different project starts from the sample dataset, not the previous
      // project's table.
      setColumns(["Name", "Age", "City"]);
      setRows([
        { id: 1, cells: ["Alice", "30", "New York"] },
        { id: 2, cells: ["Bob", "24", "London"] },
      ]);
    }
    setFilter("");
    setSort(null);
    setView("table");
  }, [storageKey]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(storageKey, JSON.stringify({ columns, rows }));
      } catch {
        // storage may be unavailable
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [columns, rows, storageKey]);

  function applyData(data: { columns: string[]; rows: string[][] } | null, source: string) {
    if (!data || data.columns.length === 0) {
      setStatus(t("Could not read data. Use CSV, TSV, JSON or XLSX."));
      return;
    }
    const nextRows = data.rows.map((row, index) => ({
      id: index + 1,
      cells: data.columns.map((_, columnIndex) => String(row[columnIndex] ?? "")),
    }));
    setColumns(data.columns);
    setRows(nextRows);
    nextIdRef.current = nextRows.length + 1;
    setStatus(`${source} · ${data.columns.length} kolon · ${nextRows.length} satır`);
    setView("table");
    setFilter("");
    setSort(null);
  }

  async function importFiles(files: FileList | File[]) {
    const file = Array.from(files)[0];
    if (!file) return;
    try {
      const data = await parseFile(file);
      applyData(data, file.name);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
    }
  }

  const filtered = useMemo(() => {
    const needle = filter.trim().toLocaleLowerCase("tr-TR");
    let list = rows;
    if (needle) {
      list = rows.filter((row) =>
        row.cells.some((cell) => cell.toLocaleLowerCase("tr-TR").includes(needle)),
      );
    }
    if (sort) {
      list = [...list].sort((left, right) => {
        const a = left.cells[sort.column] ?? "";
        const b = right.cells[sort.column] ?? "";
        const aNumber = Number(a);
        const bNumber = Number(b);
        const result =
          Number.isFinite(aNumber) && Number.isFinite(bNumber)
            ? aNumber - bNumber
            : a.localeCompare(b, "tr");
        return result * sort.dir;
      });
    }
    return list;
  }, [rows, filter, sort]);

  function applyRegex() {
    const pattern = regexPattern.trim();
    if (!pattern) {
      setStatus(t("Enter a regex pattern first."));
      return;
    }
    let expression: RegExp;
    try {
      expression = new RegExp(pattern, regexFlags);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : t("Invalid regex."));
      return;
    }
    let changed = 0;
    setRows((current) =>
      current.map((row) => {
        const value = row.cells[regexColumn] ?? "";
        let next = value;
        if (regexMode === "replace") {
          next = value.replace(expression, regexReplacement);
        } else if (regexMode === "remove") {
          next = value.replace(expression, "");
        } else {
          next = value.match(expression)?.join(", ") ?? "";
        }
        if (next !== value) changed += 1;
        return {
          ...row,
          cells: row.cells.map((cell, index) => (index === regexColumn ? next : cell)),
        };
      }),
    );
    setStatus(
      t("{changed} cell(s) updated in {column}.", {
        changed,
        column: columns[regexColumn] ?? "",
      }),
    );
  }

  const stats = useMemo(
    () =>
      columns.map((column, index) => {
        const values = rows.map((row) => Number(row.cells[index])).filter((value) => Number.isFinite(value));
        const missing = rows.filter((row) => !(row.cells[index] ?? "").trim()).length;
        if (values.length === 0) {
          return { column, numeric: false, count: 0, missing, min: 0, max: 0, mean: 0, sum: 0 };
        }
        const sum = values.reduce((total, value) => total + value, 0);
        return {
          column,
          numeric: true,
          count: values.length,
          missing,
          min: Math.min(...values),
          max: Math.max(...values),
          mean: sum / values.length,
          sum,
        };
      }),
    [columns, rows],
  );

  const numericColumns = stats
    .map((item, index) => ({ ...item, index }))
    .filter((item) => item.numeric);

  useEffect(() => {
    if (numericColumns.length === 0) return;
    if (!numericColumns.some((item) => item.index === metric)) {
      setMetric(numericColumns[0].index);
    }
  }, [metric, numericColumns]);

  const chartResult = useMemo(() => {
    const labelRows = rows.length > 40 ? rows.slice(0, 40) : rows;
    return {
      kind: "chart" as const,
      chart,
      title: `${columns[metric] ?? "Değer"} · ${chart === "bar" ? "çubuk" : "çizgi"}`,
      labels: labelRows.map((row, index) => String(row.cells[category] ?? index + 1)),
      series: [
        {
          name: columns[metric] ?? "Değer",
          values: labelRows.map((row) => Number(row.cells[metric]) || 0),
        },
      ],
    };
  }, [category, chart, columns, metric, rows]);

  function addRow() {
    const id = nextIdRef.current;
    nextIdRef.current += 1;
    setRows((current) => [...current, { id, cells: columns.map(() => "") }]);
  }

  function addColumn() {
    setColumns((current) => [...current, `Column ${current.length + 1}`]);
    setRows((current) => current.map((row) => ({ ...row, cells: [...row.cells, ""] })));
  }

  function removeColumn(index: number) {
    if (columns.length <= 1) return;
    setColumns((current) => current.filter((_, columnIndex) => columnIndex !== index));
    setRows((current) =>
      current.map((row) => ({ ...row, cells: row.cells.filter((_, cellIndex) => cellIndex !== index) })),
    );
  }

  function exportCsv() {
    const lines = [columns.map(csvCell).join(","), ...rows.map((row) => row.cells.map(csvCell).join(","))];
    download("veri.csv", "text/csv;charset=utf-8", lines.join("\n"));
  }

  function exportJson() {
    const records = rows.map((row) =>
      Object.fromEntries(columns.map((column, index) => [column, row.cells[index] ?? ""])),
    );
    download("veri.json", "application/json", JSON.stringify(records, null, 2));
  }

  async function copyMarkdown() {
    const lines = [
      `| ${columns.join(" | ")} |`,
      `| ${columns.map(() => "---").join(" | ")} |`,
      ...rows.map((row) => `| ${row.cells.join(" | ")} |`),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setStatus(t("Markdown table copied."));
    } catch {
      setStatus(t("Clipboard is unavailable."));
    }
  }

  return (
    <div className="data-studio">
      <div
        className={`data-drop${dragging ? " is-dragging" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void importFiles(event.dataTransfer.files);
        }}
      >
        <input
          ref={fileRef}
          type="file"
          accept=".csv,.tsv,.txt,.json,.xlsx,.xls"
          hidden
          onChange={(event) => {
            if (event.target.files) void importFiles(event.target.files);
            event.target.value = "";
          }}
        />
        <div className="data-drop-icon">
          <Upload size={16} />
        </div>
        <div>
          <strong>{t("Drop a file or choose one")}</strong>
          <small>CSV · TSV · JSON · XLSX</small>
        </div>
        <button onClick={() => fileRef.current?.click()}>
          <FileSpreadsheet size={11} /> {t("Choose file")}
        </button>
        <button onClick={() => setPasteOpen((current) => !current)}>
          <ClipboardCopy size={11} /> {t("Paste text")}
        </button>
      </div>

      {pasteOpen ? (
        <div className="data-paste">
          <textarea
            value={paste}
            onChange={(event) => setPaste(event.target.value)}
            placeholder={t("Paste CSV, TSV, JSON or one item per line…")}
            rows={6}
          />
          <button
            className="btn btn-primary"
            onClick={() => {
              applyData(parseText(paste), t("Pasted data"));
              setPasteOpen(false);
            }}
          >
            <Sparkles size={11} /> {t("Turn into a table")}
          </button>
        </div>
      ) : null}

      <div className="data-toolbar">
        <div className="data-views">
          <button className={view === "table" ? "is-active" : ""} onClick={() => setView("table")}>
            <Rows3 size={11} /> {t("Table")}
          </button>
          <button className={view === "stats" ? "is-active" : ""} onClick={() => setView("stats")}>
            <Sparkles size={11} /> {t("Statistics")}
          </button>
          <button className={view === "chart" ? "is-active" : ""} onClick={() => setView("chart")}>
            <BarChart3 size={11} /> {t("Chart")}
          </button>
        </div>
        <div className="data-actions">
          <button onClick={() => void copyMarkdown()}>
            <ClipboardCopy size={11} /> Markdown
          </button>
          <button onClick={exportCsv}>
            <Download size={11} /> CSV
          </button>
          <button onClick={exportJson}>
            <Download size={11} /> JSON
          </button>
        </div>
      </div>

      {view === "table" ? (
        <div className="data-regex-wrap">
          <button className="data-regex-toggle" onClick={() => setRegexOpen((value) => !value)}>
            <Regex size={11} /> {t("Regex operations")} {regexOpen ? "−" : "+"}
          </button>
          {regexOpen ? (
            <div className="data-regex-panel">
              <select value={regexColumn} onChange={(event) => setRegexColumn(Number(event.target.value))}>
                {columns.map((column, index) => (
                  <option key={index} value={index}>{column}</option>
                ))}
              </select>
              <select value={regexMode} onChange={(event) => setRegexMode(event.target.value as typeof regexMode)}>
                <option value="replace">{t("Replace")}</option>
                <option value="extract">{t("Extract matches")}</option>
                <option value="remove">{t("Remove matches")}</option>
              </select>
              <input
                value={regexPattern}
                onChange={(event) => setRegexPattern(event.target.value)}
                placeholder={t("Pattern, e.g. \\d+ or [A-Z]+")}
                spellCheck={false}
              />
              <input
                className="data-regex-flags"
                value={regexFlags}
                onChange={(event) => setRegexFlags(event.target.value)}
                placeholder="gi"
                spellCheck={false}
              />
              {regexMode === "replace" ? (
                <input
                  value={regexReplacement}
                  onChange={(event) => setRegexReplacement(event.target.value)}
                  placeholder={t("Replacement")}
                  spellCheck={false}
                />
              ) : null}
              <button onClick={applyRegex}>
                <Replace size={11} /> {t("Apply to column")}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {status ? <div className="data-status">{status}</div> : null}

      {view === "table" ? (
        <>
          <div className="data-table-tools">
            <input
              className="data-filter"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              placeholder={t("Filter rows…")}
            />
            <span>{filtered.length} / {rows.length} {t("rows")}</span>
            <button onClick={addRow}>
              <Plus size={11} /> {t("Row")}
            </button>
            <button onClick={addColumn}>
              <Plus size={11} /> {t("Column")}
            </button>
          </div>
          <div className="data-grid-wrap">
            <table className="data-grid">
              <thead>
                <tr>
                  <th className="data-row-index">#</th>
                  {columns.map((column, columnIndex) => (
                    <th key={columnIndex}>
                      <div className="data-header-cell">
                        <input
                          value={column}
                          onChange={(event) =>
                            setColumns((current) =>
                              current.map((item, index) =>
                                index === columnIndex ? event.target.value : item,
                              ),
                            )
                          }
                        />
                        <button
                          title={t("Remove column")}
                          onClick={() => {
                            setSort(
                              sort?.column === columnIndex
                                ? null
                                : { column: columnIndex, dir: 1 },
                            );
                          }}
                        >
                          {sort?.column === columnIndex ? (sort.dir === 1 ? "↑" : "↓") : "↕"}
                        </button>
                        <button title={t("Remove column")} onClick={() => removeColumn(columnIndex)}>
                          <Trash2 size={9} />
                        </button>
                      </div>
                    </th>
                  ))}
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => (
                  <tr key={row.id}>
                    <td className="data-row-index">{row.id}</td>
                    {columns.map((_, columnIndex) => (
                      <td key={columnIndex}>
                        <input
                          className="data-cell"
                          value={row.cells[columnIndex] ?? ""}
                          onChange={(event) =>
                            setRows((current) =>
                              current.map((item) =>
                                item.id === row.id
                                  ? {
                                      ...item,
                                      cells: item.cells.map((cell, index) =>
                                        index === columnIndex ? event.target.value : cell,
                                      ),
                                    }
                                  : item,
                              ),
                            )
                          }
                        />
                      </td>
                    ))}
                    <td>
                      <button
                        className="data-row-remove"
                        title={t("Remove row")}
                        onClick={() => setRows((current) => current.filter((item) => item.id !== row.id))}
                      >
                        <Trash2 size={9} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td className="data-row-index" />
                  {stats.map((item) => (
                    <td key={item.column} className="data-summary-cell">
                      {item.numeric ? (
                        <>
                          <b>Σ {item.sum}</b>
                          <small>Ø {item.mean.toFixed(2)}</small>
                        </>
                      ) : (
                        <small>{item.missing} {t("empty")}</small>
                      )}
                    </td>
                  ))}
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      ) : null}

      {view === "stats" ? (
        <div className="data-stats">
          <div className="data-stat data-stat-wide">
            <small>{t("Rows")}</small>
            <strong>{rows.length}</strong>
            <span>{t("Columns")}: {columns.length}</span>
          </div>
          {stats.map((item) => (
            <div key={item.column} className="data-stat">
              <small>{item.column}</small>
              {item.numeric ? (
                <>
                  <strong>{item.mean.toFixed(2)}</strong>
                  <span>
                    {t("Sum")} {item.sum} · {t("Average")} {item.mean.toFixed(2)}
                  </span>
                  <span>min {item.min} · max {item.max}</span>
                  <span>{item.count} {t("numeric")} · {item.missing} {t("missing")}</span>
                </>
              ) : (
                <span>{rows.length} {t("text values")} · {item.missing} {t("missing")}</span>
              )}
            </div>
          ))}
        </div>
      ) : null}

      {view === "chart" ? (
        <div className="data-chart">
          <div className="data-chart-controls">
            <label>
              {t("Category")}
              <select value={category} onChange={(event) => setCategory(Number(event.target.value))}>
                {columns.map((column, index) => (
                  <option key={index} value={index}>{column}</option>
                ))}
              </select>
            </label>
            <label>
              {t("Value")}
              <select value={metric} onChange={(event) => setMetric(Number(event.target.value))}>
                {numericColumns.length > 0 ? (
                  numericColumns.map((item) => (
                    <option key={item.index} value={item.index}>{item.column}</option>
                  ))
                ) : (
                  <option value={metric}>{t("No numeric column")}</option>
                )}
              </select>
            </label>
            <label>
              {t("Type")}
              <select value={chart} onChange={(event) => setChart(event.target.value as "bar" | "line")}>
                <option value="bar">{t("Bar")}</option>
                <option value="line">{t("Line")}</option>
              </select>
            </label>
          </div>
          {numericColumns.length > 0 ? (
            <ToolChart result={chartResult} />
          ) : (
            <div className="tools-empty">{t("Add a numeric column to draw a chart.")}</div>
          )}
        </div>
      ) : null}
    </div>
  );
}
