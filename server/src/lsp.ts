import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type {
  LspCompletionItem,
  LspDiagnostic,
  LspHover,
  LspLocation,
} from "../../shared/lsp";

interface PendingRequest {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timer: NodeJS.Timeout;
}

interface DiagnosticsWaiter {
  resolve: (items: LspDiagnostic[]) => void;
  timer: NodeJS.Timeout;
}

interface JsonRpcMessage {
  jsonrpc: "2.0";
  id?: number | string;
  method?: string;
  params?: unknown;
  result?: unknown;
  error?: { code: number; message: string };
}

export interface LspInstallHint {
  npm?: string;
  brew?: string;
  winget?: string;
  choco?: string;
  gem?: string;
  dotnet?: string;
  url?: string;
}

interface LspServerDefinition {
  id: string;
  name: string;
  command: string;
  args: string[];
  extensions: string[];
  languageId: (filePath: string) => string;
  install?: LspInstallHint;
}

export interface LspServerStatus {
  id: string;
  name: string;
  available: boolean;
  extensions: string[];
  install?: LspInstallHint;
}

const SERVERS: LspServerDefinition[] = [
  {
    id: "typescript",
    name: "TypeScript Language Server",
    command: "typescript-language-server",
    args: ["--stdio"],
    extensions: [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".mts", ".cts"],
    install: { npm: "typescript-language-server" },
    languageId: (filePath) => {
      const extension = path.extname(filePath).toLowerCase();
      if (extension === ".tsx") return "typescriptreact";
      if (extension === ".jsx") return "javascriptreact";
      if (extension === ".js" || extension === ".mjs" || extension === ".cjs") return "javascript";
      return "typescript";
    },
  },
  {
    id: "pyright",
    name: "Pyright",
    command: "pyright-langserver",
    args: ["--stdio"],
    extensions: [".py", ".pyi"],
    install: { npm: "pyright" },
    languageId: () => "python",
  },
  {
    id: "rust-analyzer",
    name: "rust-analyzer",
    command: "rust-analyzer",
    args: [],
    extensions: [".rs"],
    install: { url: "https://rustup.rs" },
    languageId: () => "rust",
  },
  {
    id: "gopls",
    name: "gopls",
    command: "gopls",
    args: ["serve"],
    extensions: [".go"],
    install: { url: "https://pkg.go.dev/golang.org/x/tools/gopls" },
    languageId: () => "go",
  },
  {
    id: "intelephense",
    name: "Intelephense",
    command: "intelephense",
    args: ["--stdio"],
    extensions: [".php"],
    install: { npm: "intelephense" },
    languageId: () => "php",
  },
  {
    id: "clangd",
    name: "clangd",
    command: "clangd",
    args: [],
    extensions: [".c", ".h", ".cc", ".cpp", ".cxx", ".hpp", ".hh", ".hxx"],
    install: { brew: "llvm", winget: "LLVM.LLVM", choco: "llvm" },
    languageId: (filePath) => (path.extname(filePath).toLowerCase() === ".c" || path.extname(filePath).toLowerCase() === ".h" ? "c" : "cpp"),
  },
  {
    id: "ruby-lsp",
    name: "Ruby LSP",
    command: "ruby-lsp",
    args: [],
    extensions: [".rb", ".rake", ".gemspec"],
    install: { gem: "ruby-lsp" },
    languageId: () => "ruby",
  },
  {
    id: "csharp-ls",
    name: "C# Language Server",
    command: "csharp-ls",
    args: [],
    extensions: [".cs", ".csx"],
    install: { dotnet: "csharp-ls" },
    languageId: () => "csharp",
  },
  {
    id: "lua-language-server",
    name: "Lua Language Server",
    command: "lua-language-server",
    args: [],
    extensions: [".lua"],
    install: { brew: "lua-language-server", choco: "lua-language-server" },
    languageId: () => "lua",
  },
  {
    id: "bash-language-server",
    name: "Bash Language Server",
    command: "bash-language-server",
    args: ["start"],
    extensions: [".sh", ".bash", ".zsh"],
    install: { npm: "bash-language-server" },
    languageId: () => "shellscript",
  },
  {
    id: "yaml-language-server",
    name: "YAML Language Server",
    command: "yaml-language-server",
    args: ["--stdio"],
    extensions: [".yaml", ".yml"],
    install: { npm: "yaml-language-server" },
    languageId: () => "yaml",
  },
  {
    id: "json-language-server",
    name: "JSON Language Server",
    command: "vscode-json-language-server",
    args: ["--stdio"],
    extensions: [".json", ".jsonc"],
    install: { npm: "vscode-langservers-extracted" },
    languageId: () => "json",
  },
  {
    id: "html-language-server",
    name: "HTML Language Server",
    command: "vscode-html-language-server",
    args: ["--stdio"],
    extensions: [".html", ".htm"],
    install: { npm: "vscode-langservers-extracted" },
    languageId: () => "html",
  },
  {
    id: "css-language-server",
    name: "CSS Language Server",
    command: "vscode-css-language-server",
    args: ["--stdio"],
    extensions: [".css", ".scss", ".less"],
    install: { npm: "vscode-langservers-extracted" },
    languageId: (filePath) => {
      const extension = path.extname(filePath).toLowerCase();
      if (extension === ".scss") return "scss";
      if (extension === ".less") return "less";
      return "css";
    },
  },
  {
    id: "kotlin-language-server",
    name: "Kotlin Language Server",
    command: "kotlin-language-server",
    args: [],
    extensions: [".kt", ".kts"],
    install: { brew: "kotlin-language-server", url: "https://github.com/fwcd/kotlin-language-server" },
    languageId: () => "kotlin",
  },
  {
    id: "sourcekit-lsp",
    name: "SourceKit-LSP",
    command: "sourcekit-lsp",
    args: [],
    extensions: [".swift"],
    install: { url: "https://swift.org" },
    languageId: () => "swift",
  },
  {
    id: "jdtls",
    name: "Eclipse JDT Language Server",
    command: "jdtls",
    args: [],
    extensions: [".java"],
    install: { brew: "jdtls", url: "https://github.com/eclipse-jdtls/eclipse.jdt.ls" },
    languageId: () => "java",
  },
  {
    id: "dart",
    name: "Dart Analysis Server",
    command: "dart",
    args: ["language-server"],
    extensions: [".dart"],
    install: { url: "https://dart.dev/get-dart" },
    languageId: () => "dart",
  },
  {
    id: "marksman",
    name: "Marksman",
    command: "marksman",
    args: ["server"],
    extensions: [".md", ".markdown"],
    install: { brew: "marksman", winget: "artempyanykh.marksman" },
    languageId: () => "markdown",
  },
];

const REQUEST_TIMEOUT_MS = 8_000;
const DIAGNOSTICS_TIMEOUT_MS = 12_000;

export function lspServerFor(filePath: string): LspServerDefinition | null {
  const extension = path.extname(filePath).toLowerCase();
  return SERVERS.find((server) => server.extensions.includes(extension)) ?? null;
}

/**
 * npm and gem shims are `.cmd`/`.bat` files on Windows. Prefer the executable
 * shim before the extensionless POSIX script so spawn never opens a text file.
 */
export function lspBinaryCandidates(
  command: string,
  platform: NodeJS.Platform = process.platform,
): string[] {
  if (platform !== "win32") return [command];
  return [`${command}.cmd`, `${command}.exe`, `${command}.bat`, command];
}

function firstExistingBinary(directory: string, command: string): string | undefined {
  for (const name of lspBinaryCandidates(command)) {
    const candidate = path.join(directory, name);
    if (fs.existsSync(candidate)) return candidate;
  }
  return undefined;
}

function resolveOnPath(command: string): string | undefined {
  if (command.includes(path.sep)) return fs.existsSync(command) ? command : undefined;
  for (const directory of (process.env.PATH ?? "").split(path.delimiter)) {
    if (!directory) continue;
    const resolved = firstExistingBinary(directory, command);
    if (resolved) return resolved;
  }
  return undefined;
}

function commandExists(command: string): boolean {
  return resolveOnPath(command) !== undefined;
}

function appLocalBinary(command: string): string | undefined {
  return firstExistingBinary(path.resolve(process.cwd(), "node_modules", ".bin"), command);
}

function projectLocalBinary(rootPath: string, command: string): string | undefined {
  return firstExistingBinary(path.resolve(rootPath, "node_modules", ".bin"), command);
}

/**
 * `cmd`/`bat` shims cannot be spawned directly on Windows. Run them through
 * ComSpec and quote every segment that contains shell metacharacters.
 */
export function windowsShellSpawn(
  command: string,
  args: string[],
  platform: NodeJS.Platform = process.platform,
  comspec = process.env.ComSpec,
): { command: string; args: string[] } {
  if (platform !== "win32" || !/\.(?:cmd|bat)$/i.test(command)) {
    return { command, args };
  }
  const quote = (value: string) =>
    /[\s"&|<>^]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
  return {
    command: comspec || "cmd.exe",
    args: ["/d", "/s", "/c", [command, ...args].map(quote).join(" ")],
  };
}

function resolveServerCommand(
  definition: LspServerDefinition,
  rootPath: string,
): { command: string; args: string[] } {
  if (definition.id === "typescript") {
    const fromSource = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "../../node_modules/typescript-language-server/lib/cli.mjs",
    );
    if (fs.existsSync(fromSource)) {
      return { command: process.execPath, args: [fromSource, ...definition.args] };
    }
    const local = appLocalBinary(definition.command) ?? projectLocalBinary(rootPath, definition.command);
    if (local) return { command: local, args: definition.args };
  } else {
    const local =
      projectLocalBinary(rootPath, definition.command) ??
      appLocalBinary(definition.command);
    if (local) return { command: local, args: definition.args };
  }
  return {
    command: resolveOnPath(definition.command) ?? definition.command,
    args: definition.args,
  };
}

export function isLspAvailable(): boolean {
  return lspServersStatus().some((server) => server.available);
}

export function lspServersStatus(): LspServerStatus[] {
  return SERVERS.map((server) => {
    const resolved = resolveServerCommand(server, process.cwd());
    return {
      id: server.id,
      name: server.name,
      available:
        resolved.command === process.execPath
          ? fs.existsSync(resolved.args[0] ?? "")
          : commandExists(resolved.command),
      extensions: server.extensions,
      install: server.install,
    };
  });
}

/**
 * Convert LSP Location / LocationLink payloads to project-relative 1-based
 * positions and drop anything outside the workspace.
 */
export function lspLocationsFrom(result: unknown, rootPath: string): LspLocation[] {
  if (!result) return [];
  const entries = Array.isArray(result) ? result : [result];
  const locations: LspLocation[] = [];
  for (const entry of entries) {
    if (!entry || typeof entry !== "object") continue;
    const value = entry as {
      uri?: string;
      range?: {
        start?: { line?: number; character?: number };
        end?: { line?: number; character?: number };
      };
      targetUri?: string;
      targetSelectionRange?: {
        start?: { line?: number; character?: number };
        end?: { line?: number; character?: number };
      };
      targetRange?: {
        start?: { line?: number; character?: number };
        end?: { line?: number; character?: number };
      };
    };
    const uri = value.uri ?? value.targetUri;
    const range = value.range ?? value.targetSelectionRange ?? value.targetRange;
    if (!uri || !range?.start) continue;
    let filePath = "";
    try {
      const absolute = realPath(fileURLToPath(uri));
      const relative = path.relative(realPath(rootPath), absolute);
      if (!relative.startsWith("..") && !path.isAbsolute(relative)) {
        filePath = relative.split(path.sep).join("/");
      }
    } catch {
      continue;
    }
    if (!filePath) continue;
    locations.push({
      filePath,
      line: (range.start.line ?? 0) + 1,
      character: (range.start.character ?? 0) + 1,
      endLine: (range.end?.line ?? range.start.line ?? 0) + 1,
      endCharacter: (range.end?.character ?? range.start.character ?? 0) + 1,
    });
    if (locations.length >= 100) break;
  }
  return locations;
}

function realPath(value: string): string {
  try {
    let real = fs.realpathSync.native(value);
    if (process.platform === "win32") {
      if (real.startsWith("\\\\?\\UNC\\")) real = `\\\\${real.slice(8)}`;
      else if (real.startsWith("\\\\?\\")) real = real.slice(4);
    }
    return real;
  } catch {
    return value;
  }
}

function uriKey(uri: string): string {
  try {
    // fileURLToPath also decodes `%3A`; some Windows servers publish
    // `file:///c%3A/...` while we send `file:///c:/...`.
    const filePath = fileURLToPath(uri);
    const normalized =
      process.platform === "win32" ? filePath.toLowerCase() : filePath;
    return normalized.split(path.sep).join("/");
  } catch {
    return process.platform === "win32" ? uri.toLowerCase() : uri;
  }
}

function uriFor(rootPath: string, filePath: string): string {
  // Expand Windows 8.3 temp paths so URIs sent to the server match the
  // canonical URIs it publishes diagnostics for.
  return pathToFileURL(realPath(path.resolve(rootPath, filePath))).toString();
}

class LspClient {
  private process: ChildProcessWithoutNullStreams;
  private buffer = Buffer.alloc(0);
  private nextId = 1;
  private pending = new Map<number, PendingRequest>();
  private diagnostics = new Map<string, LspDiagnostic[]>();
  private diagnosticSeq = new Map<string, number>();
  private diagnosticsWaiters = new Map<string, DiagnosticsWaiter[]>();
  private versions = new Map<string, number>();
  private texts = new Map<string, string>();
  private closed = false;

  constructor(
    private readonly rootPath: string,
    private readonly definition: LspServerDefinition,
  ) {
    const resolved = resolveServerCommand(definition, rootPath);
    const launch = windowsShellSpawn(resolved.command, resolved.args);
    this.process = spawn(launch.command, launch.args, {
      cwd: rootPath,
      stdio: ["pipe", "pipe", "pipe"],
      env: { ...process.env, TSS_LOG: "-level off" },
      windowsHide: true,
    });
    this.process.stdout.on("data", (chunk: Buffer) => this.onData(chunk));
    this.process.stderr.on("data", () => {
      // The language server may log warnings; diagnostics are delivered by JSON-RPC.
    });
    this.process.on("error", (error) => this.failAll(error));
    this.process.on("exit", () => {
      if (!this.closed) this.failAll(new Error("The language server exited."));
    });
  }

  private failAll(error: Error): void {
    this.closed = true;
    for (const request of this.pending.values()) {
      clearTimeout(request.timer);
      request.reject(error);
    }
    this.pending.clear();
    for (const waiters of this.diagnosticsWaiters.values()) {
      for (const waiter of waiters) {
        clearTimeout(waiter.timer);
        waiter.resolve([]);
      }
    }
    this.diagnosticsWaiters.clear();
  }

  private onData(chunk: Buffer): void {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    for (;;) {
      const headerEnd = this.buffer.indexOf("\r\n\r\n");
      if (headerEnd < 0) return;
      const header = this.buffer.subarray(0, headerEnd).toString("utf8");
      const match = /Content-Length:\s*(\d+)/i.exec(header);
      if (!match) {
        this.buffer = this.buffer.subarray(headerEnd + 4);
        continue;
      }
      const length = Number(match[1]);
      const bodyStart = headerEnd + 4;
      if (this.buffer.length < bodyStart + length) return;
      const body = this.buffer.subarray(bodyStart, bodyStart + length).toString("utf8");
      this.buffer = this.buffer.subarray(bodyStart + length);
      try {
        this.handleMessage(JSON.parse(body) as JsonRpcMessage);
      } catch {
        // Ignore malformed server messages; the next frame may still be valid.
      }
    }
  }

  private handleMessage(message: JsonRpcMessage): void {
    if (message.id !== undefined && (message.result !== undefined || message.error)) {
      const pending = this.pending.get(Number(message.id));
      if (!pending) return;
      this.pending.delete(Number(message.id));
      clearTimeout(pending.timer);
      if (message.error) pending.reject(new Error(message.error.message));
      else pending.resolve(message.result);
      return;
    }
    if (message.method === "textDocument/publishDiagnostics") {
      const params = message.params as {
        uri?: string;
        diagnostics?: {
          range: { start: { line: number; character: number }; end: { line: number; character: number } };
          severity?: number;
          message?: string;
          source?: string;
          code?: string | number;
        }[];
      };
      if (!params?.uri) return;
      const key = uriKey(params.uri);
      if (process.env.CIE_LSP_DEBUG) {
        console.error(
          `[lsp] publish ${params.uri} (${params.diagnostics?.length ?? 0}) key=${key}`,
        );
      }
      const items = (params.diagnostics ?? []).map((diagnostic) => ({
        filePath: fileURLToPath(params.uri!),
        line: diagnostic.range.start.line + 1,
        character: diagnostic.range.start.character + 1,
        endLine: diagnostic.range.end.line + 1,
        endCharacter: diagnostic.range.end.character + 1,
        severity:
          diagnostic.severity === 1
            ? ("error" as const)
            : diagnostic.severity === 2
              ? ("warning" as const)
              : diagnostic.severity === 3
                ? ("info" as const)
                : ("hint" as const),
        message: diagnostic.message ?? "",
        source: diagnostic.source,
        code: diagnostic.code,
      }));
      this.diagnostics.set(key, items);
      this.diagnosticSeq.set(key, (this.diagnosticSeq.get(key) ?? 0) + 1);
      const waiters = this.diagnosticsWaiters.get(key) ?? [];
      this.diagnosticsWaiters.delete(key);
      for (const waiter of waiters) {
        clearTimeout(waiter.timer);
        waiter.resolve(items);
      }
    }
  }

  private send(message: JsonRpcMessage): void {
    const body = JSON.stringify(message);
    this.process.stdin.write(`Content-Length: ${Buffer.byteLength(body, "utf8")}\r\n\r\n${body}`);
  }

  async request<T>(method: string, params: unknown): Promise<T> {
    if (this.closed) throw new Error("The language server is not running.");
    const id = this.nextId++;
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`LSP request timed out: ${method}`));
      }, REQUEST_TIMEOUT_MS);
      this.pending.set(id, {
        resolve: (value) => resolve(value as T),
        reject,
        timer,
      });
      this.send({ jsonrpc: "2.0", id, method, params });
    });
  }

  notify(method: string, params: unknown): void {
    if (this.closed) return;
    this.send({ jsonrpc: "2.0", method, params });
  }

  async initialize(): Promise<void> {
    const rootUri = pathToFileURL(this.rootPath).toString();
    await this.request("initialize", {
      processId: process.pid,
      rootUri,
      workspaceFolders: [{ uri: rootUri, name: path.basename(this.rootPath) }],
      capabilities: {
        textDocument: {
          synchronize: { dynamicRegistration: false },
          publishDiagnostics: {},
          hover: { contentFormat: ["markdown", "plaintext"] },
          completion: { completionItem: { snippetSupport: true, documentationFormat: ["markdown", "plaintext"] } },
          definition: {},
          references: {},
        },
        workspace: { workspaceFolders: true },
      },
    });
    this.notify("initialized", {});
  }

  async openOrUpdate(rootPath: string, filePath: string, text?: string): Promise<string> {
    const uri = uriFor(rootPath, filePath);
    const absolute = path.resolve(rootPath, filePath);
    const fs = await import("node:fs/promises");
    const key = uriKey(uri);
    const nextText = text ?? (await fs.readFile(absolute, "utf8"));
    if (this.texts.get(key) === nextText) return uri;
    const firstOpen = !this.versions.has(key);
    const version = (this.versions.get(key) ?? 0) + 1;
    this.versions.set(key, version);
    this.texts.set(key, nextText);
    if (firstOpen) {
      this.notify("textDocument/didOpen", {
        textDocument: {
          uri,
          languageId: this.definition.languageId(filePath),
          version,
          text: nextText,
        },
      });
    } else {
      this.notify("textDocument/didChange", {
        textDocument: { uri, version },
        contentChanges: [{ text: nextText }],
      });
    }
    return uri;
  }

  async diagnosticsFor(
    rootPath: string,
    filePath: string,
    text?: string,
  ): Promise<LspDiagnostic[]> {
    const uri = uriKey(uriFor(rootPath, filePath));
    const previous = this.texts.get(uri);
    const previousSeq = this.diagnosticSeq.get(uri) ?? 0;
    let waiter: DiagnosticsWaiter | null = null;
    // Register the waiter before didOpen/didChange: a fast server may publish
    // diagnostics while the open request is still in flight.
    const pending = new Promise<LspDiagnostic[]>((resolve) => {
      const timer = setTimeout(() => {
        const waiters = this.diagnosticsWaiters.get(uri) ?? [];
        this.diagnosticsWaiters.set(
          uri,
          waiters.filter((item) => item.timer !== timer),
        );
        const fresh = (this.diagnosticSeq.get(uri) ?? 0) !== previousSeq;
        if (!fresh && process.env.CIE_LSP_DEBUG) {
          console.error(
            `[lsp] diagnostics timeout for ${uri}; published=${[...this.diagnostics.keys()].join(",") || "none"}`,
          );
        }
        resolve(fresh ? this.diagnostics.get(uri) ?? [] : []);
      }, DIAGNOSTICS_TIMEOUT_MS);
      waiter = { resolve, timer };
      const waiters = this.diagnosticsWaiters.get(uri) ?? [];
      waiters.push(waiter);
      this.diagnosticsWaiters.set(uri, waiters);
    });
    await this.openOrUpdate(rootPath, filePath, text);
    const unchanged = this.texts.get(uri) === previous;
    const cached = this.diagnostics.get(uri);
    if (unchanged && cached && waiter) {
      // No didOpen/didChange was sent, so the cached publish is still current.
      const registered = waiter as DiagnosticsWaiter;
      clearTimeout(registered.timer);
      const waiters = this.diagnosticsWaiters.get(uri) ?? [];
      this.diagnosticsWaiters.set(
        uri,
        waiters.filter((item) => item !== registered),
      );
      registered.resolve(cached);
      return cached;
    }
    return pending;
  }

  async hover(
    rootPath: string,
    filePath: string,
    line: number,
    character: number,
    text?: string,
  ): Promise<LspHover | null> {
    const uri = await this.openOrUpdate(rootPath, filePath, text);
    const result = await this.request<{
      contents?: string | { kind?: string; value?: string } | (string | { language?: string; value?: string })[];
      range?: LspHover["range"];
    } | null>("textDocument/hover", {
      textDocument: { uri },
      position: { line: Math.max(0, line - 1), character: Math.max(0, character - 1) },
    });
    if (!result?.contents) return null;
    const contents = Array.isArray(result.contents)
      ? result.contents
          .map((item) => (typeof item === "string" ? item : item.value ?? ""))
          .join("\n\n")
      : typeof result.contents === "string"
        ? result.contents
        : result.contents.value ?? "";
    return { contents, range: result.range };
  }

  async completion(
    rootPath: string,
    filePath: string,
    line: number,
    character: number,
    text?: string,
  ): Promise<LspCompletionItem[]> {
    const uri = await this.openOrUpdate(rootPath, filePath, text);
    const result = await this.request<{
      items?: {
        label?: string;
        kind?: number;
        detail?: string;
        documentation?: string | { value?: string };
        insertText?: string;
      }[];
    } | {
      label?: string;
      kind?: number;
      detail?: string;
      documentation?: string | { value?: string };
      insertText?: string;
    }[] | null>("textDocument/completion", {
      textDocument: { uri },
      position: { line: Math.max(0, line - 1), character: Math.max(0, character - 1) },
      context: { triggerKind: 1 },
    });
    const items = Array.isArray(result) ? result : result?.items ?? [];
    return items.slice(0, 100).map((item) => ({
      label: item.label ?? "",
      kind: item.kind,
      detail: item.detail,
      documentation:
        typeof item.documentation === "string"
          ? item.documentation
          : item.documentation?.value,
      insertText: item.insertText,
    }));
  }

  private locationsFrom(result: unknown, rootPath: string): LspLocation[] {
    return lspLocationsFrom(result, rootPath);
  }

  async goToDefinition(
    rootPath: string,
    filePath: string,
    line: number,
    character: number,
    text?: string,
  ): Promise<LspLocation[]> {
    const uri = await this.openOrUpdate(rootPath, filePath, text);
    const result = await this.request<unknown>("textDocument/definition", {
      textDocument: { uri },
      position: { line: Math.max(0, line - 1), character: Math.max(0, character - 1) },
    });
    return this.locationsFrom(result, rootPath);
  }

  async findReferences(
    rootPath: string,
    filePath: string,
    line: number,
    character: number,
    text?: string,
  ): Promise<LspLocation[]> {
    const uri = await this.openOrUpdate(rootPath, filePath, text);
    const result = await this.request<unknown>("textDocument/references", {
      textDocument: { uri },
      position: { line: Math.max(0, line - 1), character: Math.max(0, character - 1) },
      context: { includeDeclaration: true },
    });
    return this.locationsFrom(result, rootPath);
  }

  async shutdown(): Promise<void> {
    if (this.closed) return;
    const exited = new Promise<void>((resolve) => {
      if (this.process.exitCode !== null) {
        resolve();
        return;
      }
      const timer = setTimeout(() => {
        this.process.kill("SIGKILL");
        resolve();
      }, 1_500);
      this.process.once("exit", () => {
        clearTimeout(timer);
        resolve();
      });
    });
    try {
      await this.request("shutdown", null);
      this.notify("exit", null);
    } catch {
      // The process is killed below.
    }
    this.closed = true;
    this.process.kill();
    await exited;
  }
}

const sessions = new Map<string, Promise<LspClient>>();
const idleTimers = new Map<string, NodeJS.Timeout>();
const IDLE_MS = 5 * 60_000;

function resetIdle(key: string): void {
  const existing = idleTimers.get(key);
  if (existing) clearTimeout(existing);
  idleTimers.set(
    key,
    setTimeout(() => {
      const session = sessions.get(key);
      sessions.delete(key);
      idleTimers.delete(key);
      void session?.then((client) => client.shutdown()).catch(() => undefined);
    }, IDLE_MS),
  );
}

export async function getLspClient(
  rootPath: string,
  definition: LspServerDefinition,
): Promise<LspClient> {
  const key = `${rootPath}::${definition.id}`;
  const existing = sessions.get(key);
  if (existing) {
    resetIdle(key);
    return existing;
  }
  const created = (async () => {
    const client = new LspClient(rootPath, definition);
    await client.initialize();
    return client;
  })();
  sessions.set(key, created);
  resetIdle(key);
  try {
    return await created;
  } catch (error) {
    sessions.delete(key);
    throw error;
  }
}

export function supportsLsp(filePath: string): boolean {
  return lspServerFor(filePath) !== null;
}

export async function lspDiagnostics(
  rootPath: string,
  filePath: string,
  content?: string,
): Promise<{ supported: boolean; diagnostics: LspDiagnostic[]; reason?: string }> {
  const definition = lspServerFor(filePath);
  if (!definition) {
    return {
      supported: false,
      diagnostics: [],
      reason: "No LSP server is configured for this file type.",
    };
  }
  try {
    const client = await getLspClient(rootPath, definition);
    const diagnostics = await client.diagnosticsFor(rootPath, filePath, content);
    return { supported: true, diagnostics };
  } catch (error) {
    return {
      supported: false,
      diagnostics: [],
      reason: `${definition.name} is not available: ${
        error instanceof Error ? error.message : "could not start the language server"
      }. Install it from Settings → Development environment.`,
    };
  }
}

export async function lspHover(
  rootPath: string,
  filePath: string,
  line: number,
  character: number,
  content?: string,
): Promise<LspHover | null> {
  const definition = lspServerFor(filePath);
  if (!definition) return null;
  try {
    const client = await getLspClient(rootPath, definition);
    return await client.hover(rootPath, filePath, line, character, content);
  } catch {
    return null;
  }
}

export async function lspCompletion(
  rootPath: string,
  filePath: string,
  line: number,
  character: number,
  content?: string,
): Promise<LspCompletionItem[]> {
  const definition = lspServerFor(filePath);
  if (!definition) return [];
  try {
    const client = await getLspClient(rootPath, definition);
    return await client.completion(rootPath, filePath, line, character, content);
  } catch {
    return [];
  }
}

export async function lspDefinition(
  rootPath: string,
  filePath: string,
  line: number,
  character: number,
  content?: string,
): Promise<LspLocation[]> {
  const definition = lspServerFor(filePath);
  if (!definition) return [];
  try {
    const client = await getLspClient(rootPath, definition);
    return await client.goToDefinition(rootPath, filePath, line, character, content);
  } catch {
    return [];
  }
}

export async function lspReferences(
  rootPath: string,
  filePath: string,
  line: number,
  character: number,
  content?: string,
): Promise<LspLocation[]> {
  const definition = lspServerFor(filePath);
  if (!definition) return [];
  try {
    const client = await getLspClient(rootPath, definition);
    return await client.findReferences(rootPath, filePath, line, character, content);
  } catch {
    return [];
  }
}

export async function shutdownLspSessions(): Promise<void> {
  for (const timer of idleTimers.values()) clearTimeout(timer);
  idleTimers.clear();
  const clients = [...sessions.values()];
  sessions.clear();
  await Promise.all(clients.map((client) => client.then((value) => value.shutdown()).catch(() => undefined)));
}
