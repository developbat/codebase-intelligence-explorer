import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import type {
  BuiltinResult,
  BuiltinToolGroup,
  BuiltinToolSpec,
} from "../../shared/builtinTools";
export type { BuiltinResult, BuiltinToolGroup, BuiltinToolSpec } from "../../shared/builtinTools";

export const BUILTIN_TOOLS: BuiltinToolSpec[] = [
  // Productivity
  {
    id: "todo.add",
    group: "Productivity",
    name: "Todo ekle",
    description: "Projeye yeni bir yapılacak ekler.",
    input: "json",
    example: '{"title":"Finish the report"}',
    implemented: true,
  },
  {
    id: "todo.list",
    group: "Productivity",
    name: "Todo listele",
    description: "Projedeki yapılacakları tablo olarak listeler.",
    input: "none",
    implemented: true,
  },
  {
    id: "todo.toggle",
    group: "Productivity",
    name: "Todo tamamla",
    description: "Bir yapılacağın tamamlanma durumunu değiştirir.",
    input: "json",
    example: '{"id":"todo-1"}',
    implemented: true,
  },
  {
    id: "notes.add",
    group: "Productivity",
    name: "Not ekle",
    description: "Projeye kısa bir not ekler.",
    input: "json",
    example: '{"text":"Customer feedback: make the heading larger"}',
    implemented: true,
  },
  {
    id: "notes.list",
    group: "Productivity",
    name: "Notları listele",
    description: "Projedeki notları tablo olarak listeler.",
    input: "none",
    implemented: true,
  },
  {
    id: "reminder.add",
    group: "Productivity",
    name: "Hatırlatma ekle",
    description: "Tarihli bir hatırlatma ekler.",
    input: "json",
    example: '{"text":"Ship the release","at":"2026-12-10T09:00"}',
    implemented: true,
  },
  {
    id: "reminder.list",
    group: "Productivity",
    name: "Hatırlatmaları listele",
    description: "Projedeki hatırlatmaları tablo olarak listeler.",
    input: "none",
    implemented: true,
  },
  // Data
  {
    id: "json.format",
    group: "Data",
    name: "JSON biçimlendir",
    description: "JSON metnini doğrular ve girintili hale getirir.",
    input: "text",
    example: '{"name":"Ada","age":30}',
    implemented: true,
  },
  {
    id: "json.validate",
    group: "Data",
    name: "JSON doğrula",
    description: "JSON metninin geçerli olup olmadığını söyler.",
    input: "text",
    example: '{"name":"Ada"}',
    implemented: true,
  },
  {
    id: "json.table",
    group: "Data",
    name: "JSON tablo",
    description: "Nesne dizisini veya {rows:[...]} verisini tabloya çevirir.",
    input: "json",
    example: '[{"name":"Ada","age":30},{"name":"Ege","age":24}]',
    implemented: true,
  },
  {
    id: "csv.table",
    group: "Data",
    name: "CSV tablo",
    description: "CSV metnini başlıklı bir tabloya çevirir.",
    input: "text",
    example: "name,age\nAda,30\nEge,24",
    implemented: true,
  },
  {
    id: "chart.bar",
    group: "Data",
    name: "Çubuk grafik",
    description: "Etiket ve değerlerden çubuk grafik üretir.",
    input: "json",
    example: '{"labels":["Jan","Feb","Mar"],"values":[12,19,8]}',
    implemented: true,
  },
  {
    id: "chart.line",
    group: "Data",
    name: "Çizgi grafik",
    description: "Etiket ve değerlerden çizgi grafik üretir.",
    input: "json",
    example: '{"labels":["Mon","Tue","Wed"],"values":[4,9,6]}',
    implemented: true,
  },
  // Text
  {
    id: "text.stats",
    group: "Text",
    name: "Metin istatistiği",
    description: "Karakter, kelime, satır ve cümle sayısını verir.",
    input: "text",
    example: "Hello world. This is a sample text.",
    implemented: true,
  },
  {
    id: "text.transform",
    group: "Text",
    name: "Metin dönüştür",
    description: "Büyük/küçük harf, başlık biçimi veya boşluk temizliği uygular.",
    input: "json",
    example: '{"text":"  hello world  ","mode":"title"}',
    implemented: true,
  },
  {
    id: "markdown.table",
    group: "Text",
    name: "Markdown tablo",
    description: "JSON tablo verisini Markdown tablosuna çevirir.",
    input: "json",
    example: '[{"name":"Ada","age":30}]',
    implemented: true,
  },
  // Development
  {
    id: "regex.test",
    group: "Development",
    name: "Regex test",
    description: "Bir regex'i metinde çalıştırır ve eşleşmeleri listeler.",
    input: "json",
    example: '{"pattern":"\\\\d+","text":"a1 b22 c333"}',
    implemented: true,
  },
  {
    id: "base64",
    group: "Development",
    name: "Base64",
    description: "Metni Base64'e çevirir veya Base64'ten çözer.",
    input: "json",
    example: '{"mode":"encode","text":"hello"}',
    implemented: true,
  },
  {
    id: "uuid.generate",
    group: "Development",
    name: "UUID üret",
    description: "Bir veya daha fazla UUID üretir.",
    input: "json",
    example: '{"count":3}',
    implemented: true,
  },
  // Project Management
  {
    id: "checklist.table",
    group: "Project Management",
    name: "Checklist",
    description: "JSON checklist verisini tabloya ve ilerlemeye çevirir.",
    input: "json",
    example: '[{"title":"Design","done":true},{"title":"Code","done":false}]',
    implemented: true,
  },
  {
    id: "progress.summary",
    group: "Project Management",
    name: "İlerleme özeti",
    description: "Tamamlanan/toplam oranını grafik olarak verir.",
    input: "json",
    example: '{"done":7,"total":12}',
    implemented: true,
  },
  // Utilities
  {
    id: "date.add",
    group: "Utilities",
    name: "Tarih ekle",
    description: "Bir tarihe gün ekler veya çıkarır.",
    input: "json",
    example: '{"date":"2026-12-03","days":10}',
    implemented: true,
  },
  {
    id: "date.diff",
    group: "Utilities",
    name: "Tarih farkı",
    description: "İki tarih arasındaki gün farkını verir.",
    input: "json",
    example: '{"from":"2026-12-03","to":"2026-12-20"}',
    implemented: true,
  },
  {
    id: "unit.convert",
    group: "Utilities",
    name: "Birim çevir",
    description: "Uzunluk, ağırlık veya sıcaklık birimlerini çevirir.",
    input: "json",
    example: '{"value":10,"from":"km","to":"mi"}',
    implemented: true,
  },
];

function parseJsonInput(input: unknown): unknown {
  if (typeof input !== "string") return input;
  const text = input.trim();
  if (!text) throw new Error("JSON girdisi boş.");
  return JSON.parse(text);
}

function asText(input: unknown): string {
  if (input === undefined || input === null) return "";
  return typeof input === "string" ? input : JSON.stringify(input, null, 2);
}

function tableFromRows(rows: Array<Record<string, unknown>>): BuiltinResult {
  const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))].slice(0, 24);
  return {
    kind: "table",
    columns,
    rows: rows.map((row) =>
      columns.map((column) => {
        const value = row[column];
        if (value === null || value === undefined) return "";
        if (typeof value === "number" || typeof value === "string") return value;
        return JSON.stringify(value);
      }),
    ),
  };
}

function csvRows(text: string): string[][] {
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
    } else if (char === ",") {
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

function chartFromInput(input: unknown, chart: "bar" | "line"): BuiltinResult {
  const data = parseJsonInput(input) as Record<string, unknown>;
  const labels = Array.isArray(data?.labels) ? data.labels.map((value) => String(value)) : [];
  if (labels.length === 0) throw new Error("labels dizisi gerekli.");
  let series: Array<{ name: string; values: number[] }> = [];
  if (Array.isArray(data?.series)) {
    series = (data.series as Array<Record<string, unknown>>).map((item, index) => ({
      name: String(item.name ?? `Seri ${index + 1}`),
      values: Array.isArray(item.values) ? item.values.map((value) => Number(value) || 0) : [],
    }));
  } else if (Array.isArray(data?.values)) {
    series = [
      {
        name: typeof data.label === "string" ? data.label : "Değer",
        values: data.values.map((value) => Number(value) || 0),
      },
    ];
  }
  if (series.length === 0 || series.every((item) => item.values.length === 0)) {
    throw new Error("values veya series.values dizisi gerekli.");
  }
  return {
    kind: "chart",
    title: typeof data?.title === "string" ? data.title : undefined,
    chart,
    labels,
    series,
  };
}

const PROJECT_FILES: Record<string, string> = {
  todo: "todo.json",
  notes: "notes.json",
  reminders: "reminders.json",
};

async function readProjectList(rootPath: string | undefined, name: string): Promise<any[]> {
  if (!rootPath) throw new Error("Bu tool için bir proje açık olmalı.");
  const file = path.join(rootPath, ".cie", "tools", PROJECT_FILES[name] ?? `${name}.json`);
  const raw = await fs.readFile(file, "utf8").catch(() => "[]");
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeProjectList(
  rootPath: string | undefined,
  name: string,
  list: any[],
): Promise<void> {
  if (!rootPath) throw new Error("Bu tool için bir proje açık olmalı.");
  const file = path.join(rootPath, ".cie", "tools", PROJECT_FILES[name] ?? `${name}.json`);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(list, null, 2), { encoding: "utf8", mode: 0o600 });
}

function nowIso(): string {
  return new Date().toISOString();
}

function projectId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}`;
}

export async function runBuiltinTool(
  id: string,
  input: unknown,
  rootPath?: string,
): Promise<BuiltinResult> {
  const tool = BUILTIN_TOOLS.find((item) => item.id === id && item.implemented);
  if (!tool) throw new Error(`Bilinmeyen veya henüz hazır olmayan tool: ${id}`);

  if (id === "json.format") {
    return { kind: "json", value: parseJsonInput(input) };
  }
  if (id === "json.validate") {
    try {
      parseJsonInput(input);
      return { kind: "text", title: "Geçerli JSON", text: "JSON geçerli." };
    } catch (error) {
      return {
        kind: "text",
        title: "Geçersiz JSON",
        text: error instanceof Error ? error.message : "JSON geçersiz.",
      };
    }
  }
  if (id === "json.table") {
    const value = parseJsonInput(input);
    const rows = Array.isArray(value)
      ? value
      : value && typeof value === "object" && Array.isArray((value as any).rows)
        ? (value as any).rows
        : null;
    if (!Array.isArray(rows)) throw new Error("Bir nesne dizisi veya {rows:[...]} gerekli.");
    return tableFromRows(rows.map((row) => (row && typeof row === "object" ? row : { value: row })));
  }
  if (id === "csv.table") {
    const rows = csvRows(asText(input));
    const [header, ...body] = rows;
    if (!header) throw new Error("CSV boş.");
    return {
      kind: "table",
      columns: header.map((value, index) => value.trim() || `Kolon ${index + 1}`),
      rows: body,
    };
  }
  if (id === "chart.bar" || id === "chart.line") {
    return chartFromInput(input, id === "chart.bar" ? "bar" : "line");
  }
  if (id === "text.stats") {
    const text = asText(input);
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const sentences = (text.match(/[.!?]+(?=\s|$)/g) ?? []).length;
    return {
      kind: "table",
      columns: ["Metrik", "Değer"],
      rows: [
        ["Karakter", text.length],
        ["Kelime", words],
        ["Satır", text.split(/\r?\n/).length],
        ["Cümle", sentences],
      ],
    };
  }
  if (id === "text.transform") {
    const data = parseJsonInput(input) as Record<string, unknown>;
    const text = String(data?.text ?? "");
    const mode = String(data?.mode ?? "trim");
    const transformed =
      mode === "upper"
        ? text.toUpperCase()
        : mode === "lower"
          ? text.toLowerCase()
          : mode === "title"
            ? text
                .toLocaleLowerCase("tr-TR")
                .replace(/(^|\s)\S/g, (char) => char.toLocaleUpperCase("tr-TR"))
            : mode === "trim"
              ? text.trim().replace(/\s+/g, " ")
              : text;
    return { kind: "text", title: `Metin · ${mode}`, text: transformed };
  }
  if (id === "markdown.table") {
    const table = await runBuiltinTool("json.table", input, rootPath);
    if (table.kind !== "table") throw new Error("Tablo üretilemedi.");
    const lines = [
      `| ${table.columns.join(" | ")} |`,
      `| ${table.columns.map(() => "---").join(" | ")} |`,
      ...table.rows.map((row) => `| ${row.map((value) => String(value)).join(" | ")} |`),
    ];
    return { kind: "text", title: "Markdown tablo", text: lines.join("\n") };
  }
  if (id === "regex.test") {
    const data = parseJsonInput(input) as Record<string, unknown>;
    const pattern = String(data?.pattern ?? "");
    const text = String(data?.text ?? "");
    const flags = String(data?.flags ?? "g");
    const regex = new RegExp(pattern, flags.includes("g") ? flags : `${flags}g`);
    const matches = [...text.matchAll(regex)].slice(0, 100).map((match) => [
      match[0],
      match.index ?? 0,
    ]);
    return {
      kind: "table",
      columns: ["Eşleşme", "Konum"],
      rows: matches,
    };
  }
  if (id === "base64") {
    const data = parseJsonInput(input) as Record<string, unknown>;
    const text = String(data?.text ?? "");
    const mode = String(data?.mode ?? "encode");
    const output =
      mode === "decode"
        ? Buffer.from(text, "base64").toString("utf8")
        : Buffer.from(text, "utf8").toString("base64");
    return { kind: "text", title: `Base64 · ${mode}`, text: output };
  }
  if (id === "uuid.generate") {
    const data = input === undefined || input === "" ? {} : (parseJsonInput(input) as Record<string, unknown>);
    const count = Math.max(1, Math.min(50, Number(data?.count) || 1));
    const values = Array.from({ length: count }, () => crypto.randomUUID());
    return {
      kind: "table",
      columns: ["UUID"],
      rows: values.map((value) => [value]),
    };
  }
  if (id === "checklist.table") {
    const value = parseJsonInput(input);
    const items = Array.isArray(value) ? value : [];
    const done = items.filter((item) => Boolean(item?.done)).length;
    return {
      kind: "table",
      title: `${done}/${items.length} tamamlandı`,
      columns: ["Görev", "Durum"],
      rows: items.map((item) => [String(item?.title ?? item?.text ?? ""), item?.done ? "✓" : "—"]),
    };
  }
  if (id === "progress.summary") {
    const data = parseJsonInput(input) as Record<string, unknown>;
    const done = Number(data?.done) || 0;
    const total = Math.max(0, Number(data?.total) || 0);
    const percent = total > 0 ? Math.round((done / total) * 100) : 0;
    return {
      kind: "chart",
      title: `İlerleme · %${percent}`,
      chart: "bar",
      labels: ["Tamamlanan", "Kalan"],
      series: [{ name: "Görev", values: [done, Math.max(0, total - done)] }],
    };
  }
  if (id === "date.add" || id === "date.diff") {
    const data = parseJsonInput(input) as Record<string, unknown>;
    if (id === "date.add") {
      const date = new Date(String(data?.date ?? ""));
      if (Number.isNaN(date.getTime())) throw new Error("Geçerli bir date gerekli.");
      date.setDate(date.getDate() + (Number(data?.days) || 0));
      return { kind: "text", title: "Yeni tarih", text: date.toISOString().slice(0, 10) };
    }
    const from = new Date(String(data?.from ?? ""));
    const to = new Date(String(data?.to ?? ""));
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      throw new Error("Geçerli from/to tarihleri gerekli.");
    }
    const days = Math.round((to.getTime() - from.getTime()) / 86_400_000);
    return { kind: "text", title: "Gün farkı", text: String(days) };
  }
  if (id === "unit.convert") {
    const data = parseJsonInput(input) as Record<string, unknown>;
    const value = Number(data?.value);
    const from = String(data?.from ?? "").toLowerCase();
    const to = String(data?.to ?? "").toLowerCase();
    const length: Record<string, number> = { mm: 0.001, cm: 0.01, m: 1, km: 1000, in: 0.0254, ft: 0.3048, mi: 1609.344 };
    const weight: Record<string, number> = { mg: 0.001, g: 1, kg: 1000, t: 1_000_000, oz: 28.3495, lb: 453.592 };
    let result: number;
    if (from in length && to in length) result = (value * length[from]) / length[to];
    else if (from in weight && to in weight) result = (value * weight[from]) / weight[to];
    else if (from === "c" && to === "f") result = value * 1.8 + 32;
    else if (from === "f" && to === "c") result = (value - 32) / 1.8;
    else if (from === "c" && to === "k") result = value + 273.15;
    else if (from === "k" && to === "c") result = value - 273.15;
    else throw new Error(`Desteklenmeyen birim çifti: ${from} → ${to}`);
    return { kind: "text", title: `${value} ${from} =`, text: `${Number(result.toFixed(6))} ${to}` };
  }
  if (id === "todo.list") {
    const list = await readProjectList(rootPath, "todo");
    return tableFromRows(
      list.map((item) => ({
        id: item.id,
        görev: item.title,
        durum: item.done ? "✓" : "—",
      })),
    );
  }
  if (id === "todo.add") {
    const data = parseJsonInput(input) as Record<string, unknown>;
    const title = String(data?.title ?? "").trim();
    if (!title) throw new Error("title gerekli.");
    const list = await readProjectList(rootPath, "todo");
    list.push({ id: projectId("todo"), title, done: false, createdAt: nowIso() });
    await writeProjectList(rootPath, "todo", list);
    return tableFromRows(list.map((item) => ({ id: item.id, görev: item.title, durum: item.done ? "✓" : "—" })));
  }
  if (id === "todo.toggle") {
    const data = parseJsonInput(input) as Record<string, unknown>;
    const target = String(data?.id ?? "");
    const list = await readProjectList(rootPath, "todo");
    const item = list.find((entry) => entry.id === target);
    if (!item) throw new Error(`Todo bulunamadı: ${target}`);
    item.done = !item.done;
    await writeProjectList(rootPath, "todo", list);
    return tableFromRows(list.map((entry) => ({ id: entry.id, görev: entry.title, durum: entry.done ? "✓" : "—" })));
  }
  if (id === "notes.list") {
    const list = await readProjectList(rootPath, "notes");
    return tableFromRows(list.map((item) => ({ id: item.id, not: item.text, tarih: item.createdAt })));
  }
  if (id === "notes.add") {
    const data = parseJsonInput(input) as Record<string, unknown>;
    const text = String(data?.text ?? "").trim();
    if (!text) throw new Error("text gerekli.");
    const list = await readProjectList(rootPath, "notes");
    list.push({ id: projectId("note"), text, createdAt: nowIso() });
    await writeProjectList(rootPath, "notes", list);
    return tableFromRows(list.map((item) => ({ id: item.id, not: item.text, tarih: item.createdAt })));
  }
  if (id === "reminder.list") {
    const list = await readProjectList(rootPath, "reminders");
    return tableFromRows(list.map((item) => ({ id: item.id, hatırlatma: item.text, zaman: item.at })));
  }
  if (id === "reminder.add") {
    const data = parseJsonInput(input) as Record<string, unknown>;
    const text = String(data?.text ?? "").trim();
    if (!text) throw new Error("text gerekli.");
    const list = await readProjectList(rootPath, "reminders");
    list.push({ id: projectId("rem"), text, at: String(data?.at ?? nowIso()), createdAt: nowIso() });
    await writeProjectList(rootPath, "reminders", list);
    return tableFromRows(list.map((item) => ({ id: item.id, hatırlatma: item.text, zaman: item.at })));
  }
  throw new Error(`Tool uygulanamadı: ${id}`);
}

export function formatBuiltinResult(result: BuiltinResult): string {
  if (result.kind === "table") {
    const header = `| ${result.columns.join(" | ")} |`;
    const divider = `| ${result.columns.map(() => "---").join(" | ")} |`;
    const rows = result.rows.slice(0, 40).map((row) => `| ${row.map((value) => String(value)).join(" | ")} |`);
    return [result.title, header, divider, ...rows].filter(Boolean).join("\n");
  }
  if (result.kind === "chart") {
    return `Grafik: ${result.title ?? result.chart} · ${result.labels.join(", ")}`;
  }
  if (result.kind === "json") return JSON.stringify(result.value, null, 2);
  return result.text;
}
