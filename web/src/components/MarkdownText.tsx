import type { ReactNode } from "react";
import ReactMarkdown, { defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";

const FILE_EXTENSIONS = [
  "ts",
  "tsx",
  "js",
  "jsx",
  "mjs",
  "cjs",
  "mts",
  "cts",
  "css",
  "scss",
  "sass",
  "less",
  "html",
  "htm",
  "json",
  "jsonc",
  "json5",
  "md",
  "mdx",
  "py",
  "pyi",
  "go",
  "rs",
  "java",
  "kt",
  "kts",
  "swift",
  "php",
  "rb",
  "cs",
  "cpp",
  "cc",
  "c",
  "h",
  "hpp",
  "sql",
  "yml",
  "yaml",
  "toml",
  "xml",
  "vue",
  "svelte",
  "astro",
  "sh",
  "bash",
  "zsh",
  "env",
  "txt",
  "csv",
  "tsv",
  "pdf",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "ppt",
  "pptx",
  "png",
  "jpg",
  "jpeg",
  "gif",
  "svg",
  "webp",
  "avif",
  "ico",
  "mp4",
  "webm",
  "mov",
  "mp3",
  "wav",
  "ogg",
  "flac",
  "woff",
  "woff2",
  "ttf",
  "otf",
].join("|");

const FILE_PATH_SOURCE =
  String.raw`(?:\.{1,2}\/)?(?:[A-Za-z0-9_.@+-]+\/)*[A-Za-z0-9_.@+-]+\.(?:${FILE_EXTENSIONS})`;
const FILE_REF_SOURCE = `(${FILE_PATH_SOURCE})(?::(\\d+)(?:\\s*[-–]\\s*\\d+)?|#L(\\d+))?`;

type HastNode = {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
};

type FileTarget = { path: string; line?: number };

function normalizePath(raw: string | undefined): string {
  return (raw ?? "").replace(/^\.\//, "").replace(/^\/+/, "");
}

function lineFromMatch(match: RegExpMatchArray): number | undefined {
  const line = Number(match[2] ?? match[3]);
  return Number.isFinite(line) && line > 0 ? line : undefined;
}

function parseWholeFileRef(text: string): FileTarget | null {
  if (!text || text.includes("\n")) return null;
  const match = text.match(new RegExp(`^${FILE_REF_SOURCE}$`));
  if (!match) return null;
  return { path: normalizePath(match[1]), line: lineFromMatch(match) };
}

function isBoundary(text: string, start: number, end: number): boolean {
  const before = start > 0 ? text[start - 1] : "";
  const after = end < text.length ? text[end] : "";
  return (
    (!before || !/[A-Za-z0-9_./\\-]/.test(before)) &&
    (!after || !/[A-Za-z0-9_/\\]/.test(after))
  );
}

function fileHref(path: string, line?: number): string {
  const encoded = encodeURIComponent(path);
  return line ? `cie-file:${encoded}?line=${line}` : `cie-file:${encoded}`;
}

function resolveKnownFile(path: string, allowed?: Set<string>): string | null {
  const clean = normalizePath(path);
  if (!allowed || allowed.size === 0) return clean;
  if (allowed.has(clean)) return clean;
  const matches = [...allowed].filter((file) => file.endsWith(`/${clean}`));
  return matches.length === 1 ? matches[0] : null;
}

function fileAnchor(
  display: string,
  path: string,
  line?: number,
  children?: HastNode[],
): HastNode {
  return {
    type: "element",
    tagName: "a",
    properties: {
      href: fileHref(path, line),
      className: ["cie-file-link"],
      title: path,
    },
    children: children ?? [{ type: "text", value: display }],
  };
}

function linkifyText(text: string, allowed?: Set<string>): HastNode[] | null {
  const regex = new RegExp(FILE_REF_SOURCE, "g");
  const nodes: HastNode[] = [];
  let last = 0;
  let matched = false;

  for (const match of text.matchAll(regex)) {
    const start = match.index ?? 0;
    const end = start + match[0].length;
    if (!isBoundary(text, start, end)) continue;
    const resolved = resolveKnownFile(match[1], allowed);
    if (!resolved) continue;
    matched = true;
    if (start > last) nodes.push({ type: "text", value: text.slice(last, start) });
    nodes.push(fileAnchor(match[0], resolved, lineFromMatch(match)));
    last = end;
  }

  if (!matched) return null;
  if (last < text.length) nodes.push({ type: "text", value: text.slice(last) });
  return nodes;
}

function walk(node: HastNode, allowed?: Set<string>): void {
  if (!node.children || node.children.length === 0) return;
  if (node.type === "element" && node.tagName && ["a", "pre", "script", "style"].includes(node.tagName)) {
    return;
  }

  for (let index = 0; index < node.children.length; index += 1) {
    const child = node.children[index];

    if (child.type === "element" && child.tagName === "code") {
      // Inline code that is exactly one file reference stays code, but becomes
      // a link. Fenced code blocks are skipped by the "pre" guard above.
      if (node.type === "element" && node.tagName === "pre") continue;
      const text = (child.children ?? [])
        .map((item) => (item.type === "text" ? item.value ?? "" : ""))
        .join("");
      const target = parseWholeFileRef(text);
      if (target) {
        const resolved = resolveKnownFile(target.path, allowed);
        if (resolved) {
          node.children[index] = fileAnchor(text, resolved, target.line, [child]);
        }
      }
      continue;
    }

    if (child.type === "text" && typeof child.value === "string") {
      const replacement = linkifyText(child.value, allowed);
      if (replacement) {
        node.children.splice(index, 1, ...replacement);
        index += replacement.length - 1;
      }
      continue;
    }

    walk(child, allowed);
  }
}

function rehypeFileLinks(options: { files?: string[] } = {}) {
  const allowed = options.files ? new Set(options.files) : undefined;
  return (tree: HastNode) => {
    walk(tree, allowed);
  };
}

function parseFileHref(href: string | undefined): FileTarget | null {
  if (!href) return null;
  if (href.startsWith("cie-file:")) {
    const raw = href.slice("cie-file:".length);
    const [encoded, query = ""] = raw.split("?");
    const params = new URLSearchParams(query);
    const line = Number(params.get("line"));
    try {
      return {
        path: decodeURIComponent(encoded),
        line: Number.isFinite(line) && line > 0 ? line : undefined,
      };
    } catch {
      return null;
    }
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith("#") || href.startsWith("//")) {
    return null;
  }
  const clean = normalizePath(href.split("?")[0] ?? href);
  const match = clean.match(new RegExp(`^${FILE_REF_SOURCE}$`));
  if (!match) return null;
  return { path: normalizePath(match[1]), line: lineFromMatch(match) };
}


function renderFileNodes(
  nodes: HastNode[],
  onOpenFile: (path: string, line?: number) => void,
): ReactNode[] {
  return nodes.map((node, index) => {
    if (node.type === "text") return node.value ?? "";
    if (node.type === "element" && node.tagName === "a") {
      const href = typeof node.properties?.href === "string" ? node.properties.href : "";
      const target = parseFileHref(href);
      if (target) {
        return (
          <a
            key={`file-${index}`}
            href={href}
            className="cie-file-link"
            title={target.path}
            onClick={(event) => {
              event.preventDefault();
              onOpenFile(target.path, target.line);
            }}
          >
            {node.children?.map((child) => child.value ?? "").join("")}
          </a>
        );
      }
    }
    return node.value ?? "";
  });
}

export function FileRefText({
  value,
  onOpenFile,
  files,
}: {
  value: string;
  onOpenFile?: (path: string, line?: number) => void;
  files?: string[];
}) {
  if (!onOpenFile) return <>{value}</>;
  const nodes = linkifyText(value, files ? new Set(files) : undefined) ?? [
    { type: "text", value },
  ];
  return <>{renderFileNodes(nodes, onOpenFile)}</>;
}

export function MarkdownText({
  value,
  onOpenFile,
  files,
}: {
  value: string;
  onOpenFile?: (path: string, line?: number) => void;
  files?: string[];
}) {
  return (
    <div className="md-body">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={onOpenFile ? [[rehypeFileLinks, { files }]] : []}
        urlTransform={(url) => (url.startsWith("cie-file:") ? url : defaultUrlTransform(url))}
        components={{
          a: ({ children, href, className, ...props }) => {
            const target = onOpenFile ? parseFileHref(href) : null;
            if (target && onOpenFile) {
              return (
                <a
                  {...props}
                  href={href}
                  className={["cie-file-link", className].filter(Boolean).join(" ")}
                  title={target.path}
                  onClick={(event) => {
                    event.preventDefault();
                    onOpenFile(target.path, target.line);
                  }}
                >
                  {children}
                </a>
              );
            }
            return (
              <a {...props} href={href} target="_blank" rel="noreferrer">
                {children}
              </a>
            );
          },
        }}
      >
        {value}
      </ReactMarkdown>
    </div>
  );
}
