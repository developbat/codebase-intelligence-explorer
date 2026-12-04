export interface LspDiagnostic {
  filePath: string;
  line: number;
  character: number;
  endLine: number;
  endCharacter: number;
  severity: "error" | "warning" | "info" | "hint";
  message: string;
  source?: string;
  code?: string | number;
}

export interface LspHover {
  contents: string;
  range?: {
    start: { line: number; character: number };
    end: { line: number; character: number };
  };
}

export interface LspCompletionItem {
  label: string;
  kind?: number;
  detail?: string;
  documentation?: string;
  insertText?: string;
}

export interface LspLocation {
  filePath: string;
  line: number;
  character: number;
  endLine: number;
  endCharacter: number;
}

/**
 * File extensions that can use a language server. Keep this list in sync with
 * the server definitions; `server/src/lsp.test.ts` enforces the match.
 */
export const LSP_FILE_EXTENSIONS = [
  ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".mts", ".cts",
  ".py", ".pyi",
  ".rs",
  ".go",
  ".php",
  ".c", ".h", ".cc", ".cpp", ".cxx", ".hpp", ".hh", ".hxx",
  ".rb", ".rake", ".gemspec",
  ".cs", ".csx",
  ".lua",
  ".sh", ".bash", ".zsh",
  ".yaml", ".yml",
  ".json", ".jsonc",
  ".html", ".htm",
  ".css", ".scss", ".less",
  ".kt", ".kts",
  ".swift",
  ".java",
  ".dart",
  ".md", ".markdown",
] as const;

export function isLspFile(filePath: string): boolean {
  const lower = filePath.toLowerCase();
  return LSP_FILE_EXTENSIONS.some((extension) => lower.endsWith(extension));
}
