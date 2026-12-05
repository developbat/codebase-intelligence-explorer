import { useEffect, useMemo, useRef, useState, useCallback, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { php } from "@codemirror/lang-php";
import { go } from "@codemirror/lang-go";
import { rust } from "@codemirror/lang-rust";
import { java } from "@codemirror/lang-java";
import { cpp } from "@codemirror/lang-cpp";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { sql } from "@codemirror/lang-sql";
import { json } from "@codemirror/lang-json";
import { xml } from "@codemirror/lang-xml";
import { markdown } from "@codemirror/lang-markdown";
import { StreamLanguage } from "@codemirror/language";
import { c, csharp, kotlin, scala, dart } from "@codemirror/legacy-modes/mode/clike";
import { ruby } from "@codemirror/legacy-modes/mode/ruby";
import { swift } from "@codemirror/legacy-modes/mode/swift";
import { shell } from "@codemirror/legacy-modes/mode/shell";
import { lua } from "@codemirror/legacy-modes/mode/lua";
import { r } from "@codemirror/legacy-modes/mode/r";
import { erlang } from "@codemirror/legacy-modes/mode/erlang";
import { clojure } from "@codemirror/legacy-modes/mode/clojure";
import { yaml } from "@codemirror/legacy-modes/mode/yaml";
import { toml } from "@codemirror/legacy-modes/mode/toml";
import { diff as diffMode } from "@codemirror/legacy-modes/mode/diff";
import { dockerFile } from "@codemirror/legacy-modes/mode/dockerfile";
import { cmake } from "@codemirror/legacy-modes/mode/cmake";
import { cobol } from "@codemirror/legacy-modes/mode/cobol";
import { coffeeScript } from "@codemirror/legacy-modes/mode/coffeescript";
import { commonLisp } from "@codemirror/legacy-modes/mode/commonlisp";
import { crystal } from "@codemirror/legacy-modes/mode/crystal";
import { cypher } from "@codemirror/legacy-modes/mode/cypher";
import { d } from "@codemirror/legacy-modes/mode/d";
import { elm } from "@codemirror/legacy-modes/mode/elm";
import { fortran } from "@codemirror/legacy-modes/mode/fortran";
import { gas } from "@codemirror/legacy-modes/mode/gas";
import { gherkin } from "@codemirror/legacy-modes/mode/gherkin";
import { groovy } from "@codemirror/legacy-modes/mode/groovy";
import { haskell } from "@codemirror/legacy-modes/mode/haskell";
import { haxe, hxml } from "@codemirror/legacy-modes/mode/haxe";
import { jinja2 } from "@codemirror/legacy-modes/mode/jinja2";
import { julia } from "@codemirror/legacy-modes/mode/julia";
import { liveScript } from "@codemirror/legacy-modes/mode/livescript";
import { fSharp, oCaml, sml } from "@codemirror/legacy-modes/mode/mllike";
import { nginx } from "@codemirror/legacy-modes/mode/nginx";
import { octave } from "@codemirror/legacy-modes/mode/octave";
import { pascal } from "@codemirror/legacy-modes/mode/pascal";
import { perl } from "@codemirror/legacy-modes/mode/perl";
import { powerShell } from "@codemirror/legacy-modes/mode/powershell";
import { properties } from "@codemirror/legacy-modes/mode/properties";
import { protobuf } from "@codemirror/legacy-modes/mode/protobuf";
import { pug } from "@codemirror/legacy-modes/mode/pug";
import { puppet } from "@codemirror/legacy-modes/mode/puppet";
import { scheme } from "@codemirror/legacy-modes/mode/scheme";
import { smalltalk } from "@codemirror/legacy-modes/mode/smalltalk";
import { sparql } from "@codemirror/legacy-modes/mode/sparql";
import { stex } from "@codemirror/legacy-modes/mode/stex";
import { stylus } from "@codemirror/legacy-modes/mode/stylus";
import { tcl } from "@codemirror/legacy-modes/mode/tcl";
import { vb } from "@codemirror/legacy-modes/mode/vb";
import { vbScript } from "@codemirror/legacy-modes/mode/vbscript";
import { verilog } from "@codemirror/legacy-modes/mode/verilog";
import { vhdl } from "@codemirror/legacy-modes/mode/vhdl";
import { wast } from "@codemirror/legacy-modes/mode/wast";
import { webIDL } from "@codemirror/legacy-modes/mode/webidl";
import { xQuery } from "@codemirror/legacy-modes/mode/xquery";
import { oneDark } from "@codemirror/theme-one-dark";
import { useAppTheme } from "../lib/appearance";
import { EditorView, hoverTooltip, keymap } from "@codemirror/view";
import { autocompletion, type CompletionContext } from "@codemirror/autocomplete";
import { linter, lintGutter } from "@codemirror/lint";
import { diffLines } from "diff";
import { buildClarificationSubmission } from "./chatClarification";
import {
  AlertTriangle,
  AtSign,
  Bot,
  Check,
  CheckCheck,
  Database,
  Download,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Code2,
  Copy,
  Eye,
  ExternalLink,
  FileCode2,
  Gamepad2,
  GitCompareArrows,
  Folder,
  FolderOpen,
  GripVertical,
  History,
  Info,
  Library,
  ListChecks,
  Loader2,
  Maximize2,
  MessageSquare,
  Minimize2,
  Paperclip,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Save,
  Search,
  Server,
  Settings2,
  ShieldCheck,
  Send,
  Sparkles,
  Square,
  Star,
  Terminal,
  Monitor,
  MoreHorizontal,
  Network,
  Trash2,
  Wand2,
  User,
  Upload,
  Undo2,
  TestTube2,
  WandSparkles,
  Wrench,
  X,
} from "lucide-react";
import type {
  AnalysisResult,
  ChangeReport,
  GitStatus,
  RunCommandResult,
  TestDiscovery,
  TestRunResult,
} from "../../../shared/types";
import { isLspFile, type LspLocation } from "../../../shared/lsp";
import { providerInfo, type AiAgentEvent, type AiAgentLogEntry, type AiAgentPermissionRequest, type AiAgentPlan, type AiAgentResult, type AiAgentStep, type AiReadMapEntry, type AiPermissionDecision, type AiProviderId, type AiSettingsPublic, type AiTestGenerationResult, type AiTokenUsage, type AiWorkspaceMode } from "../../../shared/ai";
import { api } from "../api";
import { ProjectSwitcher } from "./ProjectSwitcher";
import { ProjectProgressPanel } from "./ProjectProgressPanel";
import { activeProvider } from "../lib/ai";
import { buildTree, collectFolderPaths, type TreeNode } from "../lib/tree";
import { useI18n } from "../i18n";
import { FileRefText, MarkdownText } from "./MarkdownText";
import { GitDiffView } from "./GitDiffView";
import { GitSummary } from "./GitSummary";
import { GitActions } from "./GitActions";
import { ExtractionTableView } from "./ExtractionTable";
import { ContentInventoryPanel } from "./ContentInventoryPanel";
import { JsonPreview } from "./JsonPreview";
import { SystemMonitor } from "./SystemMonitor";
import type { ExtractionTable } from "../../../shared/extraction";
import { formatTokens } from "./UsageDialog";
import { formatUsd } from "../../../shared/pricing";
import { modelSupportsStudio } from "../../../shared/modelCapabilities";
import { updateStudioPrefs, useStudioPrefs } from "../lib/prefs";
import { useOnline } from "../lib/online";
import { compactConversationHistory } from "../lib/chatContext";
import { lspErrorLens } from "../lib/lspLens";
import { isProviderDeliveryFailure } from "../lib/chatErrors";
import { AGENT_PROFILES } from "../../../shared/agentProfiles";
import { QuickOpen, type QuickOpenCommand, type QuickOpenMode } from "./QuickOpen";
import { ProblemsPanel } from "./ProblemsPanel";
import { AgentPermissionDialog } from "./AgentPermissionDialog";
import { AiReviewDialog } from "./AiReviewDialog";
import type { SettingsTab } from "./SettingsScreen";
import { ShellTerminalView } from "./ShellTerminalView";
import { LibraryPicker } from "./LibraryPicker";
import type {
  ProjectTaskHistoryEntry,
  ProjectTaskQueue,
  ProjectTaskStageUsage,
} from "../../../shared/tasks";
import type { ProjectCheckpoint } from "../../../shared/checkpoints";
import type { ClarificationRequest, IntentAnalysis } from "../../../shared/intent";
import type { BrowserCheckResult } from "../../../shared/browserCheck";
import type { ProjectToolList } from "../../../shared/projectTools";
import type {
  BackgroundJob,
  DevCommandSuggestion,
  DuplicationReport,
  ProjectIndexHit,
  ProjectIndexStatus,
  RecentProject,
} from "../../../shared/types";

interface TerminalSession {
  id: string;
  title: string;
  kind: "command" | "shell";
  serverId?: string;
  shellStatus?: "running" | "exited";
  command: string;
  output: string;
  result: RunCommandResult | null;
  busy: boolean;
}


let terminalCounter = 0;

function createTerminalSession(title?: string, kind: "command" | "shell" = "command"): TerminalSession {
  terminalCounter += 1;
  return {
    id: `term-${Date.now()}-${terminalCounter}`,
    title: title ?? `${kind === "shell" ? "Shell" : "Terminal"} ${terminalCounter}`,
    kind,
    shellStatus: kind === "shell" ? "running" : undefined,
    command: "",
    output: "",
    result: null,
    busy: false,
  };
}

interface CodeStudioProps {
  analysis: AnalysisResult;
  aiSettings: AiSettingsPublic | null;
  recent?: RecentProject[];
  onSettingsSaved: (settings: AiSettingsPublic) => void;
  onRescan: () => void;
  onAnalysisLoaded?: (analysis: AnalysisResult) => void;
  onOpenProject?: () => void;
  onOpenSettings?: (tab: SettingsTab, addModel?: boolean) => void;
  onLoadRecent?: (project: RecentProject) => void;
  onRemoveRecent?: (id: string) => void;
  onOpenProjectWithPrompt?: (project: RecentProject, prompt: string) => void;
  initialPrompt?: string;
  autoRunInitialPrompt?: boolean;
  onInitialPromptConsumed?: () => void;
}

function isImagePreviewPath(filePath: string): boolean {
  return /\.(svg|png|jpe?g|gif|webp|ico)$/i.test(filePath);
}

function languageExtension(filePath: string) {
  const extension = filePath.split(".").pop()?.toLowerCase() ?? "";
  const fileName = filePath.split("/").pop()?.toLowerCase() ?? "";
  if (fileName === "dockerfile" || fileName === "containerfile" || fileName.startsWith("dockerfile.")) {
    return [StreamLanguage.define(dockerFile)];
  }
  if (fileName === "cmakelists.txt") return [StreamLanguage.define(cmake)];
  if (["makefile", "gnumakefile", "justfile"].includes(fileName)) return [StreamLanguage.define(gas)];
  if (fileName === "jenkinsfile") return [StreamLanguage.define(groovy)];
  if (fileName === "nginx.conf") return [StreamLanguage.define(nginx)];
  if (["rakefile", "gemfile", "podfile", "fastfile", "brewfile", "vagrantfile"].includes(fileName)) {
    return [StreamLanguage.define(ruby)];
  }
  if (fileName.startsWith("dockerfile.")) return [StreamLanguage.define(dockerFile)];
  if (["ts", "tsx", "mts", "cts"].includes(extension)) {
    return [javascript({ typescript: true, jsx: extension === "tsx" })];
  }
  if (["js", "jsx", "mjs", "cjs", "es6"].includes(extension)) {
    return [javascript({ jsx: extension === "jsx" })];
  }
  if (extension === "py") return [python()];
  if (["php", "php3", "php4", "php5", "inc"].includes(extension)) return [php()];
  if (extension === "go") return [go()];
  if (extension === "rs") return [rust()];
  if (extension === "java") return [java()];
  if (["c", "h"].includes(extension)) return [StreamLanguage.define(c)];
  if (["cpp", "cc", "cxx", "hpp", "hxx"].includes(extension)) return [cpp()];
  if (["kt", "kts"].includes(extension)) return [StreamLanguage.define(kotlin)];
  if (["cs", "csx"].includes(extension)) return [StreamLanguage.define(csharp)];
  if (["rb", "rake", "gemspec"].includes(extension)) return [StreamLanguage.define(ruby)];
  if (extension === "swift") return [StreamLanguage.define(swift)];
  if (["scala", "sc", "sbt"].includes(extension)) return [StreamLanguage.define(scala)];
  if (extension === "dart") return [StreamLanguage.define(dart)];
  if (["sh", "bash", "zsh", "fish"].includes(extension)) return [StreamLanguage.define(shell)];
  if (extension === "lua") return [StreamLanguage.define(lua)];
  if (extension === "r") return [StreamLanguage.define(r)];
  if (["erl", "hrl"].includes(extension)) return [StreamLanguage.define(erlang)];
  if (["clj", "cljs", "cljc", "edn"].includes(extension)) return [StreamLanguage.define(clojure)];
  if (["hs", "lhs"].includes(extension)) return [StreamLanguage.define(haskell)];
  if (["ml", "mli"].includes(extension)) return [StreamLanguage.define(oCaml)];
  if (["fs", "fsi", "fsx"].includes(extension)) return [StreamLanguage.define(fSharp)];
  if (extension === "sml") return [StreamLanguage.define(sml)];
  if (["pl", "pm", "t"].includes(extension)) return [StreamLanguage.define(perl)];
  if (extension === "jl") return [StreamLanguage.define(julia)];
  if (["groovy", "gvy", "gradle"].includes(extension)) return [StreamLanguage.define(groovy)];
  if (["ps1", "psm1", "psd1"].includes(extension)) return [StreamLanguage.define(powerShell)];
  if (extension === "cr") return [StreamLanguage.define(crystal)];
  if (extension === "elm") return [StreamLanguage.define(elm)];
  if (extension === "d") return [StreamLanguage.define(d)];
  if (["f", "f77", "f90", "f95", "f03", "for"].includes(extension)) return [StreamLanguage.define(fortran)];
  if (["pas", "dpr"].includes(extension)) return [StreamLanguage.define(pascal)];
  if (extension === "pp") return [StreamLanguage.define(puppet)];
  if (extension === "proto") return [StreamLanguage.define(protobuf)];
  if (extension === "cmake") return [StreamLanguage.define(cmake)];
  if (["cob", "cbl", "cpy"].includes(extension)) return [StreamLanguage.define(cobol)];
  if (["lisp", "cl", "el"].includes(extension)) return [StreamLanguage.define(commonLisp)];
  if (["scm", "ss", "rkt"].includes(extension)) return [StreamLanguage.define(scheme)];
  if (extension === "tcl") return [StreamLanguage.define(tcl)];
  if (extension === "vb") return [StreamLanguage.define(vb)];
  if (extension === "vbs") return [StreamLanguage.define(vbScript)];
  if (["v", "sv", "svh"].includes(extension)) return [StreamLanguage.define(verilog)];
  if (["vhd", "vhdl"].includes(extension)) return [StreamLanguage.define(vhdl)];
  if (extension === "tex" || extension === "sty" || extension === "cls" || extension === "bib") return [StreamLanguage.define(stex)];
  if (extension === "coffee") return [StreamLanguage.define(coffeeScript)];
  if (extension === "ls") return [StreamLanguage.define(liveScript)];
  if (extension === "hx") return [StreamLanguage.define(haxe)];
  if (extension === "hxml") return [StreamLanguage.define(hxml)];
  if (["properties", "ini", "cfg", "conf", "hcl", "tf", "tfvars", "nix"].includes(extension)) return [StreamLanguage.define(properties)];
  if (extension === "cypher") return [StreamLanguage.define(cypher)];
  if (["sparql", "rq"].includes(extension)) return [StreamLanguage.define(sparql)];
  if (extension === "st") return [StreamLanguage.define(smalltalk)];
  if (extension === "webidl") return [StreamLanguage.define(webIDL)];
  if (["wat", "wast", "wasm"].includes(extension)) return [StreamLanguage.define(wast)];
  if (extension === "feature") return [StreamLanguage.define(gherkin)];
  if (["jinja", "jinja2", "j2"].includes(extension)) return [StreamLanguage.define(jinja2)];
  if (extension === "nginx") return [StreamLanguage.define(nginx)];
  if (extension === "styl") return [StreamLanguage.define(stylus)];
  if (["xq", "xquery"].includes(extension)) return [StreamLanguage.define(xQuery)];
  if (["asm", "s"].includes(extension)) return [StreamLanguage.define(gas)];
  if (["diff", "patch"].includes(extension)) return [StreamLanguage.define(diffMode)];
  if (extension === "ino") return [cpp()];
  if (extension === "gd" || extension === "vy" || ["bzl", "bazel", "star"].includes(extension)) return [python()];
  if (extension === "sol") return [javascript()];
  if (extension === "zig") return [StreamLanguage.define(c)];
  if (["mk", "mak", "bat", "cmd", "awk", "sed"].includes(extension)) return [StreamLanguage.define(shell)];
  if (["yaml", "yml"].includes(extension)) return [StreamLanguage.define(yaml)];
  if (extension === "toml") return [StreamLanguage.define(toml)];
  if (extension === "sql") return [sql()];
  if (["html", "htm", "vue", "svelte", "astro", "cshtml", "razor", "tpl"].includes(extension)) return [html()];
  if (["css", "scss", "sass", "less"].includes(extension)) return [css()];
  if (["json", "jsonc", "json5", "jsonl", "ndjson", "avsc", "ipynb", "jsonnet", "libsonnet"].includes(extension)) return [json()];
  if (["xml", "svg", "plist", "xsd", "xsl", "xslt", "csproj", "vbproj", "fsproj", "props", "targets", "xaml"].includes(extension)) return [xml()];
  if (["md", "mdx", "markdown", "rmd", "qmd"].includes(extension)) return [markdown()];
  return [];
}

function agentStepTarget(step: AiAgentStep): string {
  const value = step.args.path ?? step.args.query ?? step.args.command;
  return typeof value === "string" ? value : "";
}

const MOOD_ACTIONS: Record<string, string> = {
  search_code: "searching",
  find_in_file: "searching",
  find_symbols: "searching",
  count_matches: "searching",
  project_search: "searching",
  search_document: "searching",
  search_notes: "searching",
  search_conversations: "searching",
  list_items: "searching",
  read_file: "reading",
  read_symbol: "reading",
  read_document: "reading",
  read_note: "reading",
  list_files: "reading",
  json_query: "reading",
  sqlite_query: "reading",
  csv_query: "reading",
  git_blame: "reading",
  git_info: "reading",
  diagnostics: "reading",
  lsp_hover: "reading",
  lsp_completion: "reading",
  write_file: "editing",
  replace_in_file: "editing",
  replace_many: "editing",
  append_text: "editing",
  rename_path: "editing",
  delete_file: "editing",
  format_file: "editing",
  placeholder_asset: "editing",
  transform_image: "editing",
  convert_document: "editing",
  run_command: "running",
  install_toolchain: "running",
  run_project_tool: "running",
  run_skill_script: "running",
  compress_video: "running",
  browser_check: "testing",
  run_test_scenario: "testing",
  game_check: "testing",
  graphic_check: "testing",
  mobile_check: "testing",
  mobile_screenshot: "testing",
  mobile_logs: "testing",
  install_mobile_app: "testing",
  launch_mobile_app: "testing",
  boot_mobile_device: "testing",
  open_mobile_url: "testing",
  finish: "finishing",
};

function agentMoodForAction(action: string): string {
  return MOOD_ACTIONS[action] ?? (action === "invalid" ? "thinking" : "working");
}

const FILE_TEMPLATES = [
  { id: "empty", label: "Empty file", path: "", content: "" },
  {
    id: "env",
    label: "Environment example (env.example)",
    path: "env.example",
    content:
      "# Copy this file to .env and fill in real values.\n# Real .env and key files are never created by the editor.\nAPI_KEY=\nDATABASE_URL=\n",
  },
  {
    id: "json",
    label: "JSON config example",
    path: "config.example.json",
    content: '{\n  "example": true\n}\n',
  },
  {
    id: "yaml",
    label: "YAML config example",
    path: "config.example.yaml",
    content: "# Copy this file to config.yaml\nexample: true\n",
  },
  {
    id: "toml",
    label: "TOML config example",
    path: "config.example.toml",
    content: "# Copy this file to config.toml\nexample = true\n",
  },
] as const;

function quickCommandsFor(analysis: AnalysisResult): string[] {
  const commands: string[] = [];
  if (analysis.frameworks?.some((framework) => ["Jest", "Vitest"].includes(framework))) {
    commands.push("npm test", "npm run build");
  }
  if (analysis.frameworks?.includes("Laravel")) {
    commands.push("php artisan test");
  }
  if (analysis.languages.python > 0) {
    commands.push("pytest");
  }
  if (analysis.languages.php > 0 && !analysis.frameworks?.includes("Laravel")) {
    commands.push("vendor/bin/phpunit");
  }
  if (analysis.frameworks?.includes("Flutter")) {
    commands.push("flutter test", "flutter analyze");
  }
  if (analysis.files.some((file) => file.path === "project.godot")) {
    commands.push("godot --headless --path . --quit");
  }
  if (commands.length === 0) commands.push("npm test");
  return [...new Set(commands)].slice(0, 4);
}

function StudioTree({
  nodes,
  depth,
  expanded,
  onToggle,
  onOpen,
  selected,
}: {
  nodes: TreeNode[];
  depth: number;
  expanded: Set<string>;
  onToggle: (path: string) => void;
  onOpen: (path: string) => void;
  selected: string | null;
}) {
  return (
    <>
      {nodes.map((node) => {
        const isFolder = node.type === "folder";
        const isExpanded = expanded.has(node.path);
        return (
          <div key={node.path}>
            <button
              className={`studio-tree-row ${isFolder ? "is-folder" : "is-file"} ${selected === node.path ? "is-selected" : ""}`}
              style={{ paddingLeft: `${8 + depth * 12}px` }}
              onClick={() => (isFolder ? onToggle(node.path) : onOpen(node.path))}
              title={node.path}
            >
              {isFolder ? (
                isExpanded ? (
                  <ChevronDown size={12} />
                ) : (
                  <ChevronRight size={12} />
                )
              ) : (
                <span className="studio-tree-spacer" />
              )}
              {isFolder ? (
                isExpanded ? (
                  <FolderOpen size={13} />
                ) : (
                  <Folder size={13} />
                )
              ) : (
                <FileCode2 size={13} />
              )}
              <span>{node.name}</span>
            </button>
            {isFolder && isExpanded ? (
              <StudioTree
                nodes={node.children}
                depth={depth + 1}
                expanded={expanded}
                onToggle={onToggle}
                onOpen={onOpen}
                selected={selected}
              />
            ) : null}
          </div>
        );
      })}
    </>
  );
}

function CopyMessageButton({ value }: { value: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  async function copy() {
    let copiedOk = false;
    try {
      await navigator.clipboard.writeText(value);
      copiedOk = true;
    } catch {
      // Fall back for non-secure contexts and embedded browsers.
      try {
        const area = document.createElement("textarea");
        area.value = value;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        copiedOk = document.execCommand("copy");
        area.remove();
      } catch {
        copiedOk = false;
      }
    }
    if (copiedOk) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1_500);
    }
  }
  return (
    <button className={`studio-answer-copy${copied ? " is-copied" : ""}`} onClick={() => void copy()}>
      {copied ? <Check size={10} /> : <Copy size={10} />}
      {copied ? t("Copied") : t("Copy")}
    </button>
  );
}

function CollapsibleAnswer({
  value,
  onOpenFile,
  files,
}: {
  value: string;
  onOpenFile?: (path: string, line?: number) => void;
  files?: string[];
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(true);
  // The final report should read like a report, not an internal checklist.
  const display = value.replace(/^(\s*)[-*]\s+\[[ xX]\]\s+/gm, "$1- ");
  const long = display.length > 420 || display.split("\n").filter((line) => line.trim()).length > 5;
  return (
    <>
      <div className={`studio-answer-body ${open ? "is-expanded" : "is-collapsed"}`}>
        <MarkdownText value={display} files={files} onOpenFile={onOpenFile} />
      </div>
      <div className="studio-answer-actions">
        {long ? (
          <button
            className="studio-answer-toggle"
            onClick={() => setOpen((current) => !current)}
            title={open ? t("Show less") : t("Show full result")}
            aria-label={open ? t("Show less") : t("Show full result")}
          >
            {open ? <ChevronUp size={10} /> : <ChevronDown size={10} />}
            {open ? t("Show less") : t("Show full result")}
          </button>
        ) : null}
        <CopyMessageButton value={display} />
      </div>
    </>
  );
}


function isLspEditorPath(filePath: string): boolean {
  return isLspFile(filePath);
}

function lspPosition(view: EditorView, lineNumber: number, character: number): number {
  const line = view.state.doc.line(
    Math.min(Math.max(1, lineNumber), view.state.doc.lines),
  );
  return Math.min(view.state.doc.length, line.from + Math.max(0, character - 1));
}

function lspCompletionType(kind?: number): string {
  const types: Record<number, string> = {
    2: "method",
    3: "function",
    4: "constructor",
    5: "field",
    6: "variable",
    7: "class",
    8: "interface",
    9: "module",
    10: "property",
    13: "enum",
    14: "keyword",
    15: "snippet",
    21: "constant",
  };
  return kind ? types[kind] ?? "text" : "text";
}

function lspEditorExtensions(
  projectId: string,
  filePath: string,
  onOpenLocation?: (location: LspLocation) => void,
  onReferences?: (locations: LspLocation[]) => void,
) {
  if (!isLspEditorPath(filePath)) return [];
  const currentText = (view: EditorView) => {
    const text = view.state.doc.toString();
    // The API accepts 1 MB JSON bodies; larger buffers fall back to the disk copy.
    return text.length <= 900_000 ? text : undefined;
  };
  const positionAt = (view: EditorView, pos: number) => {
    const line = view.state.doc.lineAt(pos);
    return { line: line.number, character: pos - line.from + 1 };
  };
  const hover = hoverTooltip(
    async (view, pos) => {
      const line = view.state.doc.lineAt(pos);
      const result = await api.lsp
        .hover(
          projectId,
          filePath,
          line.number,
          pos - line.from + 1,
          currentText(view),
        )
        .catch(() => null);
      if (!result?.hover?.contents) return null;
      return {
        pos,
        create() {
          const dom = document.createElement("div");
          dom.className = "cm-lsp-hover";
          dom.textContent = result.hover?.contents ?? "";
          return { dom };
        },
      };
    },
    { hoverTime: 350 },
  );
  const completion = autocompletion({
    override: [
      async (context: CompletionContext) => {
        const line = context.state.doc.lineAt(context.pos);
        const result = await api.lsp
          .completion(
            projectId,
            filePath,
            line.number,
            context.pos - line.from + 1,
            context.state.doc.length <= 900_000
              ? context.state.doc.toString()
              : undefined,
          )
          .catch(() => null);
        if (!result?.items?.length) return null;
        const word = context.matchBefore(/[\w$]*/);
        return {
          from: word?.from ?? context.pos,
          options: result.items.map((item) => ({
            label: item.label,
            detail: item.detail,
            info: item.documentation,
            type: lspCompletionType(item.kind),
            apply: item.insertText ?? item.label,
          })),
        };
      },
    ],
  });
  const diagnostics = linter(
    async (view) => {
      const result = await api.lsp
        .diagnostics(projectId, filePath, currentText(view))
        .catch(() => null);
      if (!result?.supported) return [];
      return result.diagnostics.map((item) => ({
        from: lspPosition(view, item.line, item.character),
        to: lspPosition(view, item.endLine, item.endCharacter),
        severity:
          item.severity === "error"
            ? ("error" as const)
            : item.severity === "warning"
              ? ("warning" as const)
              : ("info" as const),
        message: item.message,
        source: item.source,
      }));
    },
    { delay: 800 },
  );
  const goToDefinition = (view: EditorView) => {
    const { line, character } = positionAt(view, view.state.selection.main.head);
    void api.lsp
      .definition(projectId, filePath, line, character, currentText(view))
      .then((result) => {
        const location = result.locations[0];
        if (location) onOpenLocation?.(location);
      })
      .catch(() => undefined);
    return true;
  };
  const findReferences = (view: EditorView) => {
    const { line, character } = positionAt(view, view.state.selection.main.head);
    void api.lsp
      .references(projectId, filePath, line, character, currentText(view))
      .then((result) => onReferences?.(result.locations))
      .catch(() => undefined);
    return true;
  };
  const definitionKeymap = keymap.of([
    { key: "F12", run: goToDefinition },
    { key: "Shift-F12", run: findReferences },
  ]);
  const definitionClick = EditorView.domEventHandlers({
    mousedown(event, view) {
      if (event.button !== 0 || !(event.metaKey || event.ctrlKey)) return false;
      const pos = view.posAtCoords({ x: event.clientX, y: event.clientY });
      if (pos === null) return false;
      const { line, character } = positionAt(view, pos);
      void api.lsp
        .definition(projectId, filePath, line, character, currentText(view))
        .then((result) => {
          const location = result.locations[0];
          if (location) onOpenLocation?.(location);
        })
        .catch(() => undefined);
      return false;
    },
  });
  return [
    hover,
    completion,
    lintGutter(),
    diagnostics,
    definitionKeymap,
    definitionClick,
  ];
}

function PipelineTrace({
  message,
}: {
  message: {
    intent?: IntentAnalysis;
    taskQueue?: ProjectTaskQueue;
    logs?: AiAgentLogEntry[];
  };
}) {
  const intent = message.intent;
  const logs = message.logs ?? [];
  const prompt = logs.find(
    (entry) => entry.label === "Prompt selected" || entry.label === "Context plan",
  )?.detail;
  const skillNames = [
    ...new Set(
      logs
        .filter(
          (entry) =>
            entry.label === "Skill selected by intent" || entry.label === "Skill auto-match",
        )
        .flatMap((entry) =>
          (entry.detail ?? "")
            .split("·")[0]
            .split(",")
            .map((name) => name.trim())
            .filter(Boolean),
        ),
    ),
  ];
  const suggestions = logs.find((entry) => entry.label === "Capability suggestions")?.detail;
  if (!intent && !message.taskQueue && !prompt && skillNames.length === 0) return null;
  return (
    <div className="studio-pipeline-trace">
      <div className="studio-pipeline-title">Pipeline</div>
      {intent ? (
        <div className="studio-pipeline-row">
          <b>Intent</b>
          <span>
            {intent.kind} · {intent.scope} · {intent.mode} · {intent.verification} ·{" "}
            {intent.context}
          </span>
        </div>
      ) : null}
      {intent?.understanding ? (
        <div className="studio-pipeline-row">
          <b>Goal</b>
          <span>{intent.understanding}</span>
        </div>
      ) : null}
      {intent?.toolGroups?.length ? (
        <div className="studio-pipeline-row">
          <b>Tools</b>
          <span>{intent.toolGroups.join(", ")}</span>
        </div>
      ) : null}
      {suggestions ? (
        <div className="studio-pipeline-row">
          <b>Suggested</b>
          <span>{suggestions}</span>
        </div>
      ) : null}
      {skillNames.length ? (
        <div className="studio-pipeline-row">
          <b>Skills</b>
          <span>{skillNames.join(", ")}</span>
        </div>
      ) : null}
      {prompt ? (
        <div className="studio-pipeline-row">
          <b>Prompt</b>
          <span>{prompt}</span>
        </div>
      ) : null}
      {message.taskQueue?.tasks?.length ? (
        <div className="studio-pipeline-row">
          <b>Plan</b>
          <span>
            {message.taskQueue.tasks
              .slice(0, 8)
              .map((task) => task.title)
              .join(" → ")}
          </span>
        </div>
      ) : null}
    </div>
  );
}

export function CodeStudio({
  analysis,
  aiSettings,
  recent = [],
  onSettingsSaved,
  onRescan,
  onAnalysisLoaded,
  onOpenProject,
  onOpenSettings,
  onLoadRecent,
  onRemoveRecent,
  onOpenProjectWithPrompt,
  initialPrompt,
  autoRunInitialPrompt,
  onInitialPromptConsumed,
}: CodeStudioProps) {
  const { t, locale } = useI18n();
  const appTheme = useAppTheme();
  const lightEditor = appTheme === "light";
  const [modelPickerOpen, setModelPickerOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [intentOpenIndex, setIntentOpenIndex] = useState<number | null>(null);
  const [pendingContinue, setPendingContinue] = useState<{ goal: string } | null>(null);
  const [chainBusy, setChainBusy] = useState(false);
  const [modelCatalog, setModelCatalog] = useState<string[]>([]);
  const [modelCatalogBusy, setModelCatalogBusy] = useState(false);
  const [modelCatalogProvider, setModelCatalogProvider] = useState<AiProviderId | null>(null);
  const [modelDraft, setModelDraft] = useState("");
  const configuredProviders = (aiSettings?.providers ?? []).filter(
    (provider) =>
      provider.enabled !== false &&
      (provider.hasKey ||
        provider.id === "custom" ||
        provider.id === "local" ||
        provider.custom),
  );
  const providerDisplayName = (id: AiProviderId) =>
    aiSettings?.providers.find((provider) => provider.id === id)?.name ?? providerInfo(id).name;
  const fallbackProvider = activeProvider(aiSettings);
  const modelChain = aiSettings?.fallback?.chain ?? [];
  // Settings are the single source of truth: the first selected model is the
  // active model, then the saved default, then the first configured provider.
  const codeChain = modelChain.filter((item) =>
    modelSupportsStudio("code", item.provider, item.model),
  );
  const settingsActive = codeChain[0]
    ? { provider: codeChain[0].provider as AiProviderId, model: codeChain[0].model }
    : aiSettings && modelSupportsStudio("code", aiSettings.defaultProvider, aiSettings.defaultModel)
      ? { provider: aiSettings.defaultProvider, model: aiSettings.defaultModel }
      : null;
  const codeModel =
    settingsActive && configuredProviders.some((provider) => provider.id === settingsActive.provider)
      ? settingsActive
      : fallbackProvider
        ? { provider: fallbackProvider.provider, model: fallbackProvider.model }
        : null;
  const active = codeModel;
  const pickerProvider = modelCatalogProvider ?? active?.provider ?? configuredProviders[0]?.id ?? null;
  const [pathOverrides, setPathOverrides] = useState<Record<string, string>>({});
  const [deletedPaths, setDeletedPaths] = useState<Set<string>>(new Set());
  const tree = useMemo(() => {
    const applyOverrides = (filePath: string) => {
      let result = filePath;
      for (const [from, to] of Object.entries(pathOverrides)) {
        if (result === from || result.startsWith(`${from}/`)) {
          result = to + result.slice(from.length);
        }
      }
      return result;
    };
    const isDeleted = (filePath: string) =>
      [...deletedPaths].some(
        (deleted) => filePath === deleted || filePath.startsWith(`${deleted}/`),
      );
    return buildTree(
      analysis.files
        .map((file) => ({ ...file, path: applyOverrides(file.path) }))
        .filter((file) => !isDeleted(file.path)),
    );
  }, [analysis.files, pathOverrides, deletedPaths]);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [openTabs, setOpenTabs] = useState<string[]>([]);
  const [activeFile, setActiveFile] = useState<string | null>(null);
  const [referenceLocations, setReferenceLocations] = useState<LspLocation[]>([]);
  const [quickOpen, setQuickOpen] = useState<QuickOpenMode | null>(null);
  const [quickOpenNonce, setQuickOpenNonce] = useState(0);
  const openLocationRef = useRef<(location: LspLocation) => void>(() => {});
  const lspExtensions = useMemo(
    () =>
      activeFile
        ? lspEditorExtensions(
            analysis.id,
            activeFile,
            (location) => openLocationRef.current(location),
            (locations) => {
              setReferenceLocations(locations);
              setQuickOpenNonce((value) => value + 1);
              setQuickOpen("locations");
            },
          )
        : [],
    [analysis.id, activeFile],
  );
  const lspLens = useMemo(
    () =>
      activeFile && isLspEditorPath(activeFile)
        ? lspErrorLens(analysis.id, activeFile)
        : [],
    [analysis.id, activeFile],
  );
  openLocationRef.current = (location) => {
    void openFileAt(location.filePath, location.line, location.character);
  };
  const [contents, setContents] = useState<Record<string, string>>({});
  const [savedContents, setSavedContents] = useState<Record<string, string>>({});
  const [fileLoading, setFileLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [analysisStale, setAnalysisStale] = useState(false);
  const [terminals, setTerminals] = useState<TerminalSession[]>(() => [createTerminalSession()]);
  const [activeTerminalId, setActiveTerminalId] = useState(() => terminals[0]?.id ?? "");
  const terminalOutputRef = useRef<Record<string, string>>({});
  const [terminalSearch, setTerminalSearch] = useState("");
  const terminalFlushRef = useRef<Record<string, number | null>>({});
  const terminalAbortRef = useRef<Record<string, AbortController | null>>({});
  const agentTerminalRef = useRef<string | null>(null);
  const [jobs, setJobs] = useState<BackgroundJob[]>([]);
  const [jobOutputs, setJobOutputs] = useState<Record<string, string>>({});
  const [jobError, setJobError] = useState<string | null>(null);
  const [devCommands, setDevCommands] = useState<DevCommandSuggestion[]>([]);
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [commandFavorites, setCommandFavorites] = useState<string[]>([]);
  const [commandHistoryOpen, setCommandHistoryOpen] = useState(false);
  const commandHistoryIndexRef = useRef(-1);
  const jobOffsetsRef = useRef<Record<string, number>>({});
  const jobsTickRef = useRef(false);
  const [bottomTab, setBottomTab] = useState<"terminal" | "tests" | "problems" | "jobs" | "checks">("terminal");
  const [terminalInputOpen, setTerminalInputOpen] = useState(true);
  const [testDiscovery, setTestDiscovery] = useState<TestDiscovery | null>(null);
  const [testCommand, setTestCommand] = useState("");
  const [testBusy, setTestBusy] = useState(false);
  const [testResult, setTestResult] = useState<TestRunResult | null>(null);
  const [testOutput, setTestOutput] = useState("");
  const testAbortRef = useRef<AbortController | null>(null);
  const prefs = useStudioPrefs(analysis.id);
  const online = useOnline();
  const testTimeout = prefs.testTimeout;
  const setTestTimeout = (value: number) => updateStudioPrefs({ testTimeout: value });
  const [testGenInstruction, setTestGenInstruction] = useState("");
  const [testGenBusy, setTestGenBusy] = useState(false);
  const [testGenResult, setTestGenResult] = useState<AiTestGenerationResult | null>(null);
  const agentAbortRef = useRef<AbortController | null>(null);
  const agentStopRequestedRef = useRef(false);
  const autoContinueRef = useRef({ count: 0, key: "" });
  const [liveBrowser, setLiveBrowser] = useState(
    () => localStorage.getItem("cie:live-browser") === "1",
  );
  const [liveFrameReady, setLiveFrameReady] = useState(false);
  const [liveFrameKey, setLiveFrameKey] = useState(0);
  const [liveArmed, setLiveArmed] = useState(false);
  useEffect(() => {
    localStorage.setItem("cie:live-browser", liveBrowser ? "1" : "0");
  }, [liveBrowser]);
  const agentAllowWrite = prefs.agentAllowWrite;
  const setAgentAllowWrite = (value: boolean) =>
    updateStudioPrefs({ agentAllowWrite: value }, analysis.id);
  const agentAllowCommands = prefs.agentAllowCommands;
  const setAgentAllowCommands = (value: boolean) =>
    updateStudioPrefs({ agentAllowCommands: value }, analysis.id);
  const [permissionQueue, setPermissionQueue] = useState<AiAgentPermissionRequest[]>([]);
  const [permissionBusy, setPermissionBusy] = useState(false);
  const permissionRequest = permissionQueue[0] ?? null;
  const [chatInput, setChatInput] = useState("");
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const chatTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [agentProfile, setAgentProfile] = useState<string>(() => {
    const stored = localStorage.getItem(`cie:agent-profile:${analysis.id}`);
    return stored && AGENT_PROFILES.some((profile) => profile.id === stored) ? stored : "auto";
  });
  const [studioMode, setStudioMode] = useState<AiWorkspaceMode>(() => {
    const stored = localStorage.getItem(`cie:studio-mode:${analysis.id}`);
    return stored === "plan" ? "plan" : "build";
  });
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [chatRetryQuestion, setChatRetryQuestion] = useState<string | null>(null);
  type StudioChatMessage = {
    role: "user" | "assistant";
    content: string;
    note?: boolean;
    status?: "running" | "waiting" | "stopped" | "failed" | "done";
    evidence?: { path: string; startLine?: number }[];
    steps?: AiAgentStep[];
    logs?: AiAgentLogEntry[];
    tokenUsage?: AiTokenUsage;
    costUsd?: number;
    plan?: AiAgentPlan;
    planPath?: string;
    mode?: AiWorkspaceMode;
    provider?: string;
    model?: string;
    taskQueue?: ProjectTaskQueue;
    stages?: ProjectTaskStageUsage;
    intent?: IntentAnalysis;
    changeReport?: ChangeReport;
    readMap?: AiReadMapEntry[];
    extraction?: ExtractionTable;
    changedFiles?: string[];
  };
  type StudioChatTab = { id: string; title: string; createdAt: string; updatedAt: string };
  const [chatMessages, setChatMessages] = useState<StudioChatMessage[]>([]);
  const [chatTabs, setChatTabs] = useState<StudioChatTab[]>([]);
  const [activeChatId, setActiveChatId] = useState("");
  const [chatSwitchNotice, setChatSwitchNotice] = useState<string | null>(null);
  const [chatLiveSteps, setChatLiveSteps] = useState<AiAgentStep[]>([]);
  const [chatLiveLogs, setChatLiveLogs] = useState<AiAgentLogEntry[]>([]);
  const [chatLivePlan, setChatLivePlan] = useState<AiAgentPlan | null>(null);
  const [chatLiveAnswer, setChatLiveAnswer] = useState("");
  const [taskQueue, setTaskQueue] = useState<ProjectTaskQueue | null>(null);
  const [taskHistory, setTaskHistory] = useState<ProjectTaskHistoryEntry[]>([]);
  const [checkpoints, setCheckpoints] = useState<ProjectCheckpoint[] | null>(null);
  const [checkpointsBusy, setCheckpointsBusy] = useState(false);
  const [checkpointError, setCheckpointError] = useState<string | null>(null);
  const [checkpointRestoreBusy, setCheckpointRestoreBusy] = useState<string | null>(null);
  const [checkpointMessage, setCheckpointMessage] = useState<string | null>(null);
  const [progressRefreshing, setProgressRefreshing] = useState(false);
  const rightMoreRef = useRef<HTMLDetailsElement | null>(null);
  const [clarification, setClarification] = useState<{
    request: ClarificationRequest;
    original: string;
  } | null>(null);
  const [confirmation, setConfirmation] = useState<{
    intent: IntentAnalysis;
    original: string;
  } | null>(null);
  const [modelNotice, setModelNotice] = useState<{
    from: { provider: string; model: string };
    to: { provider: string; model: string };
    reason: string;
  } | null>(null);
  const lastIntentRef = useRef<IntentAnalysis | null>(null);
  const [waitSeconds, setWaitSeconds] = useState(0);
  const chatLiveLogsRef = useRef<AiAgentLogEntry[]>([]);
  const lastIndexedChatRef = useRef<Record<string, string>>({});
  const chatHydratedRef = useRef(false);
  const skipChatSaveRef = useRef(false);
  const chatServerSaveRef = useRef<number | null>(null);
  const chatServerUpdatedAtRef = useRef("");
  const chatDirtyRef = useRef(false);
  const chatSaveVersionRef = useRef(0);
  const [summaryBusy, setSummaryBusy] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<"files" | "chat">("chat");
  const [leftWidth, setLeftWidth] = useState(() => {
    const stored = Number(localStorage.getItem("cie:studio-left-width"));
    const width = typeof window === "undefined" ? 1280 : window.innerWidth;
    const max = Math.max(180, Math.min(560, width - 220 - 280));
    return Math.max(180, Math.min(Number.isFinite(stored) ? stored : 252, max));
  });
  const [rightWidth, setRightWidth] = useState(() => {
    const stored = Number(localStorage.getItem("cie:studio-right-width"));
    const width = typeof window === "undefined" ? 1280 : window.innerWidth;
    const max = Math.max(220, Math.min(900, width - 180 - 280));
    return Math.max(220, Math.min(Number.isFinite(stored) ? stored : 420, max));
  });
  const [chatExpanded, setChatExpanded] = useState(false);
  const [previewFullscreen, setPreviewFullscreen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [rightTab, setRightTab] = useState<"preview" | string>("preview");
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [footerTab, setFooterTab] = useState<"chat" | "console" | "git">("chat");
  const [footerHeight, setFooterHeight] = useState(() => {
    const stored = Number(localStorage.getItem("cie:studio-footer-height"));
    return Number.isFinite(stored) && stored >= 180 ? stored : 260;
  });
  const [footerGit, setFooterGit] = useState<GitStatus | null>(null);
  const [footerGitRefresh, setFooterGitRefresh] = useState(0);
  const [footerGitBusy, setFooterGitBusy] = useState(false);
  const [footerGitError, setFooterGitError] = useState<string | null>(null);
  const footerDragRef = useRef<{ startY: number; startHeight: number } | null>(null);
  const [indexStatus, setIndexStatus] = useState<ProjectIndexStatus | null>(null);
  const [environmentAlert, setEnvironmentAlert] = useState<{ names: string[] } | null>(null);
  const [checkCommand, setCheckCommand] = useState("");
  const [checkOutput, setCheckOutput] = useState("");
  const [checkBusy, setCheckBusy] = useState(false);
  const [checkResult, setCheckResult] = useState<RunCommandResult | null>(null);
  const autoCheck = prefs.autoCheck;
  const setAutoCheck = (value: boolean) => updateStudioPrefs({ autoCheck: value });
  const autoSyntax = prefs.autoSyntax;
  const setAutoSyntax = (value: boolean) => updateStudioPrefs({ autoSyntax: value });
  const autoFormat = prefs.autoFormat;
  const setAutoFormat = (value: boolean) => updateStudioPrefs({ autoFormat: value });
  const [syntaxBusy, setSyntaxBusy] = useState(false);
  const [duplication, setDuplication] = useState<DuplicationReport | null>(null);
  const [duplicationBusy, setDuplicationBusy] = useState(false);
  const [browserCheck, setBrowserCheck] = useState<BrowserCheckResult | null>(null);
  const [browserCheckBusy, setBrowserCheckBusy] = useState(false);
  const [browserCheckError, setBrowserCheckError] = useState<string | null>(null);
  const [gameEngine, setGameEngine] = useState<string | null>(null);
  const [projectTools, setProjectTools] = useState<ProjectToolList | null>(null);
  const [projectToolsBusy, setProjectToolsBusy] = useState(false);
  const checkOutputRef = useRef("");
  const checkFlushRef = useRef<number | null>(null);
  const checkAbortRef = useRef<AbortController | null>(null);
  const [indexSearchOpen, setIndexSearchOpen] = useState(false);
  const [indexQuery, setIndexQuery] = useState("");
  const [indexResults, setIndexResults] = useState<ProjectIndexHit[]>([]);
  const [indexSearchBusy, setIndexSearchBusy] = useState(false);
  const [fileAction, setFileAction] = useState<{ type: "rename" | "delete"; path: string } | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [fileActionBusy, setFileActionBusy] = useState(false);
  const [newFileOpen, setNewFileOpen] = useState(false);
  const [newFileDraft, setNewFileDraft] = useState("");
  const [newFileTemplate, setNewFileTemplate] = useState<string>("empty");
  const [newFileBusy, setNewFileBusy] = useState(false);
  const [assetBusy, setAssetBusy] = useState(false);
  const assetInputRef = useRef<HTMLInputElement | null>(null);
  const taskFileInputRef = useRef<HTMLInputElement | null>(null);
  const [attachment, setAttachment] = useState<{ path: string; name: string; bytes: number } | null>(null);
  const [formatting, setFormatting] = useState(false);
  const workflowScrollRef = useRef<HTMLDivElement>(null);
  const [resizing, setResizing] = useState<"left" | "right" | null>(null);
  const [previewPath, setPreviewPath] = useState("");
  const [extraHtmlFiles, setExtraHtmlFiles] = useState<string[]>([]);
  const [previewKey, setPreviewKey] = useState(0);
  const [livePreviewUrl, setLivePreviewUrl] = useState("");
  const [runResult, setRunResult] = useState<{
    command: string;
    cwd: string;
    output: string;
    exitCode: number | null;
    durationMs: number;
    source: "manual" | "agent";
    at: string;
  } | null>(null);
  const [agentChangeReport, setAgentChangeReport] = useState<ChangeReport | null>(null);
  const [changeReportBusy, setChangeReportBusy] = useState(false);
  const [changeReportError, setChangeReportError] = useState<string | null>(null);
  const [selectedChangePath, setSelectedChangePath] = useState("");
  const [undoBusy, setUndoBusy] = useState(false);
  const requestRef = useRef(0);
  const studioRef = useRef<HTMLDivElement>(null);
  const editorViewRef = useRef<EditorView | null>(null);
  const pendingOpenFileRef = useRef<string | null>(null);
  const [pendingLine, setPendingLine] = useState<number | null>(null);
  const [pendingCharacter, setPendingCharacter] = useState<number | null>(null);
  const autoRunPromptRef = useRef<string | null>(null);
  const keepRightTabRef = useRef(false);
  const resumePollRef = useRef<number | null>(null);
  const autoPreviewPickedRef = useRef(false);

  useEffect(
    () => () => {
      if (resumePollRef.current != null) {
        window.clearTimeout(resumePollRef.current);
        resumePollRef.current = null;
      }
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    chatHydratedRef.current = false;
    skipChatSaveRef.current = true;
    const tabsKey = `cie:studio-chat-tabs:${analysis.id}`;
    const activeKey = `cie:studio-active-chat:${analysis.id}`;
    const legacyKey = `cie:studio-chat:${analysis.id}`;
    const messageKey = (tabId: string) => `cie:studio-chat:${analysis.id}:${tabId}`;
    const readMessages = (tabId: string): StudioChatMessage[] => {
      try {
        const parsed = JSON.parse(localStorage.getItem(messageKey(tabId)) ?? "[]") as StudioChatMessage[];
        return Array.isArray(parsed) ? parsed.slice(-40) : [];
      } catch {
        return [];
      }
    };
    const writeLocal = (
      tabs: StudioChatTab[],
      activeId: string,
      messages: Record<string, StudioChatMessage[]>,
    ) => {
      try {
        localStorage.setItem(tabsKey, JSON.stringify(tabs));
        localStorage.setItem(activeKey, activeId);
        for (const [tabId, list] of Object.entries(messages)) {
          localStorage.setItem(messageKey(tabId), JSON.stringify(list.slice(-40)));
        }
      } catch {
        // storage may be unavailable
      }
    };
    const applyState = (
      tabs: StudioChatTab[],
      activeId: string,
      messages: Record<string, StudioChatMessage[]>,
    ) => {
      setChatTabs(tabs);
      setActiveChatId(activeId);
      setChatMessages(messages[activeId] ?? []);
      setChatSwitchNotice(null);
    };
    const readLocal = () => {
      let tabs: StudioChatTab[] = [];
      try {
        const parsedTabs = JSON.parse(localStorage.getItem(tabsKey) ?? "[]") as StudioChatTab[];
        tabs = Array.isArray(parsedTabs)
          ? parsedTabs
              .filter((tab) => tab && typeof tab.id === "string")
              .map((tab) => ({
                ...tab,
                updatedAt: tab.updatedAt ?? tab.createdAt ?? new Date().toISOString(),
              }))
          : [];
      } catch {
        tabs = [];
      }
      if (tabs.length === 0) {
        const id = `chat-${Date.now()}`;
        const at = new Date().toISOString();
        tabs = [{ id, title: t("New chat"), createdAt: at, updatedAt: at }];
        let migrated: StudioChatMessage[] = [];
        try {
          const legacy = JSON.parse(localStorage.getItem(legacyKey) ?? "[]") as StudioChatMessage[];
          migrated = Array.isArray(legacy) ? legacy.slice(-40) : [];
        } catch {
          migrated = [];
        }
        localStorage.setItem(messageKey(id), JSON.stringify(migrated));
      }
      const storedActive = localStorage.getItem(activeKey) ?? "";
      const activeId = tabs.some((tab) => tab.id === storedActive) ? storedActive : tabs[0].id;
      const messages: Record<string, StudioChatMessage[]> = {};
      for (const tab of tabs) messages[tab.id] = readMessages(tab.id);
      return { tabs, activeId, messages };
    };

    const local = readLocal();
    writeLocal(local.tabs, local.activeId, local.messages);
    applyState(local.tabs, local.activeId, local.messages);
    window.setTimeout(() => {
      chatHydratedRef.current = true;
      skipChatSaveRef.current = false;
    }, 0);

    // Project chats live in .cie/agent/chats.json so they survive app updates
    // and are shared by the packaged app and the dev UI for the same project.
    void api.projectChats
      .load(analysis.id)
      .then((server) => {
        if (cancelled) return;
        chatServerUpdatedAtRef.current = server?.updatedAt ?? "";
        const tabs = Array.isArray(server?.tabs) ? (server.tabs as StudioChatTab[]) : [];
        if (tabs.length === 0) {
          void api.projectChats
            .save(analysis.id, {
              version: 1,
              tabs: local.tabs,
              activeId: local.activeId,
              messages: local.messages,
            })
            .then((result) => {
              if (!cancelled) chatServerUpdatedAtRef.current = result.updatedAt ?? "";
            })
            .catch(() => undefined);
          return;
        }
        const messages: Record<string, StudioChatMessage[]> = {};
        for (const tab of tabs) {
          const stored = server.messages?.[tab.id];
          messages[tab.id] = Array.isArray(stored)
            ? (stored as StudioChatMessage[]).slice(-40)
            : readMessages(tab.id);
        }
        const activeId = tabs.some((tab) => tab.id === server.activeId)
          ? server.activeId
          : tabs[0].id;
        writeLocal(tabs, activeId, messages);
        skipChatSaveRef.current = true;
        applyState(tabs, activeId, messages);
        window.setTimeout(() => {
          skipChatSaveRef.current = false;
        }, 0);
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [analysis.id]);

  // The packaged app and the dev UI share .cie/agent/chats.json. Poll it so a
  // conversation written by one window appears in the other without a reload.
  useEffect(() => {
    let cancelled = false;
    async function syncFromServer() {
      if (cancelled || !chatHydratedRef.current || chatBusy || chatDirtyRef.current) return;
      const server = await api.projectChats.load(analysis.id).catch(() => null);
      if (cancelled || !server?.updatedAt) return;
      if (server.updatedAt === chatServerUpdatedAtRef.current) return;
      const tabs = Array.isArray(server.tabs) ? (server.tabs as StudioChatTab[]) : [];
      if (tabs.length === 0) return;
      const messages: Record<string, StudioChatMessage[]> = {};
      for (const tab of tabs) {
        const stored = server.messages?.[tab.id];
        messages[tab.id] = Array.isArray(stored)
          ? (stored as StudioChatMessage[]).slice(-40)
          : [];
      }
      const activeId = tabs.some((tab) => tab.id === server.activeId)
        ? server.activeId
        : tabs[0].id;
      chatServerUpdatedAtRef.current = server.updatedAt;
      skipChatSaveRef.current = true;
      try {
        localStorage.setItem(`cie:studio-chat-tabs:${analysis.id}`, JSON.stringify(tabs));
        localStorage.setItem(`cie:studio-active-chat:${analysis.id}`, activeId);
        for (const tab of tabs) {
          localStorage.setItem(
            `cie:studio-chat:${analysis.id}:${tab.id}`,
            JSON.stringify(messages[tab.id] ?? []),
          );
        }
      } catch {
        // storage may be unavailable
      }
      setChatTabs(tabs);
      setActiveChatId(activeId);
      setChatMessages(messages[activeId] ?? []);
      window.setTimeout(() => {
        skipChatSaveRef.current = false;
      }, 0);
    }
    const timer = window.setInterval(() => void syncFromServer(), 8_000);
    const onFocus = () => void syncFromServer();
    const onVisible = () => {
      if (document.visibilityState === "visible") void syncFromServer();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    void syncFromServer();
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [analysis.id, chatBusy]);

  useEffect(() => {
    if (!initialPrompt) return;
    setChatInput(initialPrompt);
    if (autoRunInitialPrompt) autoRunPromptRef.current = initialPrompt;
    onInitialPromptConsumed?.();
  }, [initialPrompt, autoRunInitialPrompt, onInitialPromptConsumed]);

  useEffect(() => {
    if (!autoRunPromptRef.current || !active || chatBusy) return;
    const prompt = autoRunPromptRef.current;
    autoRunPromptRef.current = null;
    void askProject(prompt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, chatBusy, initialPrompt, autoRunInitialPrompt]);

  useEffect(() => {
    setOpenTabs([]);
    setActiveFile(null);
    setContents({});
    setSavedContents({});
    const freshTerminal = createTerminalSession();
    setTerminals([freshTerminal]);
    setActiveTerminalId(freshTerminal.id);
    terminalOutputRef.current = {};
    agentTerminalRef.current = null;
    setJobs([]);
    setJobOutputs({});
    jobOffsetsRef.current = {};
    checkAbortRef.current?.abort();
    setCheckOutput("");
    setCheckCommand("");
    setCheckResult(null);
    setDuplication(null);
    setBrowserCheck(null);
    setBrowserCheckError(null);
    setGameEngine(null);
    setProjectTools(null);
    testAbortRef.current?.abort();
    setTestResult(null);
    setTestOutput("");
    setPendingLine(null);
    setPermissionQueue([]);
    setPermissionBusy(false);
    setTaskQueue(null);
    setError(null);
    setMessage(null);
    setAnalysisStale(false);
  }, [analysis.id]);

  useEffect(() => {
    if (!pendingLine || !activeFile) return;
    const timer = window.setTimeout(() => {
      const view = editorViewRef.current;
      if (!view) return;
      const lineNumber = Math.min(Math.max(1, pendingLine), view.state.doc.lines);
      const line = view.state.doc.line(lineNumber);
      const column = Math.min(
        Math.max(1, pendingCharacter ?? 1),
        line.length + 1,
      );
      const anchor = Math.min(line.to, line.from + column - 1);
      view.dispatch({
        selection: { anchor },
        effects: EditorView.scrollIntoView(anchor, { y: "center" }),
      });
      view.focus();
      setPendingLine(null);
      setPendingCharacter(null);
    }, 140);
    return () => window.clearTimeout(timer);
  }, [pendingLine, pendingCharacter, activeFile]);

  useEffect(() => {
    void api
      .toolchains(false, analysis.id)
      .then((report) => {
        const names = report.tools
          .filter((tool) => report.recommendedMissing.includes(tool.id))
          .map((tool) => tool.name);
        setEnvironmentAlert(names.length > 0 ? { names } : null);
      })
      .catch(() => setEnvironmentAlert(null));
  }, [analysis.id]);
  useEffect(() => {
    void api.tasks
      .get(analysis.id)
      .then((result) => {
        setTaskQueue(result.queue);
        setTaskHistory(result.history ?? []);
      })
      .catch(() => undefined);
  }, [analysis.id]);
  useEffect(() => {
    const stored = localStorage.getItem(`cie:studio-mode:${analysis.id}`);
    setStudioMode(stored === "plan" ? "plan" : "build");
  }, [analysis.id]);
  useEffect(() => {
    localStorage.setItem(`cie:studio-mode:${analysis.id}`, studioMode);
  }, [analysis.id, studioMode]);
  const readOnlyMode = studioMode !== "build";
  const effectiveAllowWrite = readOnlyMode ? false : agentAllowWrite;
  const effectiveAllowCommands = readOnlyMode ? false : agentAllowCommands;
  useEffect(() => {
    localStorage.setItem(`cie:agent-profile:${analysis.id}`, agentProfile);
  }, [analysis.id, agentProfile]);
  const modePlaceholder =
    studioMode === "plan"
      ? t("Add a goal or criterion; AI will integrate it into the project plan…")
      : t("Describe the change; the agent plans and builds it…");
  const readOnlyBlocked = Boolean(
    chatError &&
      /READ_ONLY_WRITE_BLOCKED|current workspace mode is read-only|read-only mode only inspects/i.test(
        chatError,
      ),
  );
  const lastUserMessage =
    [...chatMessages].reverse().find((message) => message.role === "user")?.content ?? "";
  const blockedRetryQuestion = chatRetryQuestion || lastUserMessage || chatInput;
  const selectedChange =
    agentChangeReport?.files.find((file) => file.path === selectedChangePath) ??
    agentChangeReport?.files[0];
  const selectedStructural = agentChangeReport?.structural.find(
    (change) => change.path === selectedChange?.path,
  );

  useEffect(() => {
    if (studioMode !== "build") return;
    if (!chatError) return;
    if (!/READ_ONLY_WRITE_BLOCKED|current workspace mode is read-only|read-only mode only inspects/i.test(chatError)) {
      return;
    }
    setChatError(null);
    setChatRetryQuestion(null);
  }, [studioMode, chatError]);

  useEffect(() => {
    let cancelled = false;
    api.tasks
      .get(analysis.id)
      .then((result) => {
        if (!cancelled) {
          setTaskQueue(result.queue);
          setTaskHistory(result.history ?? []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTaskQueue(null);
          setTaskHistory([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [analysis.id]);

  // While the server owns a running task loop, keep the queue fresh even if
  // the chat stream was interrupted or the page was reloaded.
  useEffect(() => {
    if (taskQueue?.status !== "running") return;
    let cancelled = false;
    const timer = window.setInterval(() => {
      void api.tasks
        .get(analysis.id)
        .then((result) => {
          if (cancelled) return;
          if (result.queue) setTaskQueue(result.queue);
          setTaskHistory(result.history ?? []);
        })
        .catch(() => undefined);
    }, 4000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [analysis.id, taskQueue?.status]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setProjectToolsBusy(true);
      try {
        const result = await api.projectTools(analysis.id);
        if (!cancelled) setProjectTools(result);
      } catch {
        if (!cancelled) setProjectTools(null);
      } finally {
        if (!cancelled) setProjectToolsBusy(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [analysis.id]);

  useEffect(() => {
    const readList = (key: string) => {
      try {
        const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
        return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
      } catch {
        return [];
      }
    };
    setCommandHistory(readList(`cie:studio-command-history:${analysis.id}`).slice(0, 50));
    setCommandFavorites(readList(`cie:studio-command-favorites:${analysis.id}`).slice(0, 30));
    setCommandHistoryOpen(false);
    commandHistoryIndexRef.current = -1;
    let cancelled = false;
    void api.processes
      .devCommands(analysis.id)
      .then((result) => {
        if (!cancelled) setDevCommands(result.commands);
      })
      .catch(() => {
        if (!cancelled) setDevCommands([]);
      });
    return () => {
      cancelled = true;
    };
  }, [analysis.id]);

  useEffect(() => {
    if (!activeChatId || chatMessages.length < 2 || chatBusy) return;
    const timer = window.setTimeout(() => {
      const firstUser = chatMessages.find((message) => message.role === "user");
      const title =
        firstUser?.content.slice(0, 500) ||
        chatTabs.find((tab) => tab.id === activeChatId)?.title ||
        t("New chat");
      const answer = chatMessages
        .map(
          (message) =>
            `${message.role === "user" ? "User" : "Agent"}: ${message.content}`,
        )
        .join("\n\n")
        .slice(-24_000);
      const signature = `${activeChatId}:${chatMessages.length}:${answer.length}`;
      if (lastIndexedChatRef.current[activeChatId] === signature) return;
      lastIndexedChatRef.current[activeChatId] = signature;
      void api
        .importConversations(analysis.id, [
          { question: title, answer, chatId: activeChatId },
        ])
        .catch(() => {
          // conversation import is best-effort
        });
    }, 1_200);
    return () => window.clearTimeout(timer);
  }, [analysis.id, activeChatId, chatBusy, chatMessages, chatTabs, t]);

  useEffect(() => {
    if (!chatTabs.length) return;
    localStorage.setItem(`cie:studio-chat-tabs:${analysis.id}`, JSON.stringify(chatTabs));
    scheduleServerChatSave();
  }, [analysis.id, chatTabs]);

  useEffect(() => {
    if (!activeChatId) return;
    localStorage.setItem(`cie:studio-active-chat:${analysis.id}`, activeChatId);
    scheduleServerChatSave();
  }, [analysis.id, activeChatId]);

  useEffect(() => {
    if (!chatHydratedRef.current || !activeChatId) return;
    if (skipChatSaveRef.current) {
      skipChatSaveRef.current = false;
      return;
    }
    chatDirtyRef.current = true;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(
          `cie:studio-chat:${analysis.id}:${activeChatId}`,
          JSON.stringify(
            chatMessages
              .slice(-40)
              .map(({ role, content, evidence, tokenUsage, logs, plan, planPath, mode, provider, model, taskQueue, intent, changedFiles }) => ({
                role,
                content,
                evidence,
                tokenUsage,
                logs: logs?.slice(-150),
                plan,
                planPath,
                mode,
                provider,
                model,
                taskQueue,
                intent,
                changedFiles,
              })),
          ),
        );
      } catch {
        // storage may be unavailable
      }
      scheduleServerChatSave();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [analysis.id, activeChatId, chatMessages]);

  useEffect(() => {
    if (!activeChatId) return;
    const firstUser = chatMessages.find((message) => message.role === "user");
    if (!firstUser) return;
    setChatTabs((current) =>
      current.map((tab) =>
        tab.id === activeChatId && tab.title === t("New chat")
          ? { ...tab, title: firstUser.content.replace(/\s+/g, " ").slice(0, 44) }
          : tab,
      ),
    );
  }, [activeChatId, chatMessages, t]);

  useEffect(() => {
    if (!activeChatId || chatMessages.length === 0) return;
    const at = new Date().toISOString();
    setChatTabs((current) =>
      current.map((tab) =>
        tab.id === activeChatId && tab.updatedAt !== at
          ? { ...tab, updatedAt: at }
          : tab,
      ),
    );
  }, [activeChatId, chatMessages]);

  async function selectCodeModel(provider: AiProviderId, model: string) {
    const next = {
      provider,
      model:
        model.trim() ||
        aiSettings?.providers.find((item) => item.id === provider)?.model ||
        "",
    };
    if (!next.model) return;
    if (!modelSupportsStudio("code", next.provider, next.model)) return;
    setChainBusy(true);
    try {
      const rest = modelChain.filter(
        (item) => !(item.provider === next.provider && item.model === next.model),
      );
      const updated = await api.ai.updateSettings({
        defaultProvider: next.provider,
        defaultModel: next.model,
        fallback: { chain: [next, ...rest] },
      });
      const auto =
        aiSettings?.autoSwitchModels !== false
          ? await api.ai.autoConfigureAgents().catch(() => null)
          : null;
      onSettingsSaved(auto?.settings ?? updated);
      const continueGoal = pendingContinue?.goal;
      setPendingContinue(null);
      if (continueGoal) {
        void askProject(continueGoal, false, {
          retryFailed: true,
          skipClarify: true,
          workspaceMode: "build",
          provider: next.provider,
          model: next.model,
        });
      }
    } finally {
      setChainBusy(false);
      setModelPickerOpen(false);
      setModelCatalog([]);
      setModelCatalogProvider(null);
    }
  }

  async function saveModelChain(next: { provider: string; model: string }[]) {
    setChainBusy(true);
    try {
      const first = next[0];
      const updated = await api.ai.updateSettings({
        fallback: { chain: next },
        ...(first
          ? { defaultProvider: first.provider as AiProviderId, defaultModel: first.model }
          : {}),
      });
      const auto =
        aiSettings?.autoSwitchModels !== false
          ? await api.ai.autoConfigureAgents().catch(() => null)
          : null;
      onSettingsSaved(auto?.settings ?? updated);
    } finally {
      setChainBusy(false);
    }
  }

  function isModelSelected(provider: AiProviderId | null | undefined, model: string): boolean {
    if (!provider) return false;
    return modelChain.some((item) => item.provider === provider && item.model === model);
  }

  async function toggleModelInChain(provider: AiProviderId, model: string) {
    if (!model) return;
    const exists = modelChain.some((item) => item.provider === provider && item.model === model);
    await saveModelChain(
      exists
        ? modelChain.filter((item) => !(item.provider === provider && item.model === model))
        : [...modelChain, { provider, model }],
    );
  }

  async function removeModelFromChain(index: number) {
    await saveModelChain(modelChain.filter((_, itemIndex) => itemIndex !== index));
  }

  async function loadModels(provider: AiProviderId, refresh = false) {
    setModelCatalogBusy(true);
    setModelCatalogProvider(provider);
    try {
      const response = await api.ai.models(provider, refresh);
      setModelCatalog(
        response.models.filter((model) => modelSupportsStudio("code", provider, model)),
      );
    } catch {
      setModelCatalog([]);
    } finally {
      setModelCatalogBusy(false);
    }
  }

  function openModelPicker() {
    const provider = codeModel?.provider ?? configuredProviders[0]?.id ?? null;
    setModelDraft(codeModel?.model ?? "");
    setModelPickerOpen((value) => !value);
    setModelCatalog([]);
    setModelCatalogProvider(provider);
    if (provider) void loadModels(provider);
  }

  const quickCommands = useMemo(() => quickCommandsFor(analysis), [analysis]);
  const livePreviewUrls = useMemo(
    // Only expose addresses of servers that are actually running; a crashed
    // Python process must not leave a dead frame (and its traceback) on screen.
    () => [...new Set(jobs.filter((job) => job.status === "running").flatMap((job) => job.urls ?? []))],
    [jobs],
  );
  useEffect(() => {
    if (livePreviewUrl && !livePreviewUrls.includes(livePreviewUrl)) {
      setLivePreviewUrl("");
      autoPreviewPickedRef.current = false;
    }
  }, [livePreviewUrl, livePreviewUrls]);
  useEffect(() => {
    if (!livePreviewUrl && livePreviewUrls.length > 0 && !autoPreviewPickedRef.current) {
      autoPreviewPickedRef.current = true;
      setLivePreviewUrl(livePreviewUrls[0]);
      setRightTab("preview");
    }
  }, [livePreviewUrl, livePreviewUrls]);
  const htmlFiles = useMemo(
    () => [
      ...new Set([
        ...analysis.files
          .filter((file) => /\.html?$/i.test(file.path))
          .map((file) => file.path),
        // The agent may create index.html before the analysis is refreshed.
        ...extraHtmlFiles,
      ]),
    ],
    [analysis.files, extraHtmlFiles],
  );
  const projectRuleFiles = useMemo(
    () =>
      analysis.files
        .map((file) => file.path)
        .filter((filePath) => /(^|\/)AGENTS\.md$/i.test(filePath)),
    [analysis.files],
  );
  const mentionMatches = useMemo(() => {
    if (mentionQuery === null) return [] as string[];
    const query = mentionQuery.toLowerCase();
    return analysis.files
      .map((file) => file.path)
      .filter((filePath) => !filePath.startsWith(".cie/"))
      .filter((filePath) => !query || filePath.toLowerCase().includes(query))
      .slice(0, 8);
  }, [analysis.files, mentionQuery]);
  const inventory = useMemo(() => {
    const counts = { html: 0, js: 0, css: 0, php: 0, python: 0, other: 0 };
    for (const file of analysis.files) {
      if (/\.html?$/i.test(file.path)) counts.html += 1;
      else if (/\.(js|mjs|cjs|jsx|ts|tsx)$/i.test(file.path)) counts.js += 1;
      else if (/\.(css|scss|sass|less)$/i.test(file.path)) counts.css += 1;
      else if (/\.php$/i.test(file.path)) counts.php += 1;
      else if (/\.py$/i.test(file.path)) counts.python += 1;
      else counts.other += 1;
    }
    return counts;
  }, [analysis.files]);
  const activeContent = activeFile ? contents[activeFile] ?? "" : "";
  const effectivePreviewPath = htmlFiles.includes(previewPath) ? previewPath : htmlFiles[0] ?? "";
  const activeTerminal = terminals.find((terminal) => terminal.id === activeTerminalId) ?? terminals[0];
  const terminalSearchQuery = terminalSearch.trim().toLowerCase();
  const terminalOutput = activeTerminal?.output ?? "";
  const terminalSearchMatches = terminalSearchQuery
    ? terminalOutput.split("\n").filter((line) => line.toLowerCase().includes(terminalSearchQuery))
    : [];
  const displayedTerminalOutput = terminalSearchQuery
    ? terminalSearchMatches.join("\n") || t("No matching log lines.")
    : terminalOutput ||
      (activeTerminal?.busy
        ? t("Running…")
        : activeTerminal?.result
          ? t("No output.")
          : t("No command output yet."));
  const terminalsRef = useRef(terminals);
  useEffect(() => {
    terminalsRef.current = terminals;
  }, [terminals]);
  useEffect(() => {
    // The agent terminal is output-oriented; collapse the command input so the
    // log gets the space. A shell/other terminal keeps the input visible.
    setTerminalInputOpen(activeTerminal?.title !== t("Agent"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTerminal?.id]);
  useEffect(() => {
    return () => {
      for (const terminal of terminalsRef.current) {
        if (terminal.kind === "shell" && terminal.serverId) {
          void api.terminals.close(analysis.id, terminal.serverId).catch(() => {
            // project switch cleanup is best-effort
          });
        }
      }
    };
  }, [analysis.id]);
  const activeSaved = activeFile ? savedContents[activeFile] ?? "" : "";
  const dirty = Boolean(activeFile && activeContent !== activeSaved);
  const activeLanguage = activeFile?.split(".").pop()?.toUpperCase() ?? "";
  const projectFilePaths = analysis.files.map((file) => file.path);
  const liveTokens = chatLiveSteps.reduce(
    (total, step) => total + (step.tokenUsage?.totalTokens ?? 0),
    0,
  );
  const checkGroups = [
    { label: t("Typecheck"), commands: analysis.tooling?.typecheckCommands ?? [] },
    { label: t("Lint"), commands: analysis.tooling?.lintCommands ?? [] },
    { label: t("Format check"), commands: analysis.tooling?.formatCommands ?? [] },
    { label: t("Build"), commands: analysis.tooling?.buildCommands ?? [] },
  ];
  const studioCommands: QuickOpenCommand[] = [
    {
      id: "open-file",
      label: t("Open file…"),
      hint: "⌘P",
      run: () => setQuickOpen("files"),
    },
    {
      id: "search",
      label: t("Search in project…"),
      hint: "⌘⇧F",
      run: () => setQuickOpen("search"),
    },
    {
      id: "definition",
      label: t("Go to definition"),
      hint: "F12",
      run: definitionAtCursor,
    },
    {
      id: "references",
      label: t("Find references"),
      hint: "⇧F12",
      run: referencesAtCursor,
    },
    {
      id: "problems",
      label: t("Show problems"),
      run: () => setBottomTab("problems"),
    },
    {
      id: "tests",
      label: t("Run tests"),
      run: () => void runTests(),
    },
    {
      id: "format",
      label: t("Format document"),
      run: () => void formatActiveFile(),
    },
    {
      id: "save",
      label: t("Save file"),
      hint: "⌘S",
      run: () => void saveFile(),
    },
    {
      id: "new-file",
      label: t("New file"),
      run: () => setNewFileOpen(true),
    },
  ];
  const liveStep = chatLiveSteps[chatLiveSteps.length - 1];
  const liveLog = chatLiveLogs[chatLiveLogs.length - 1];
  const liveActivity = (() => {
    if (!chatBusy) return null;
    const receiving = liveLog?.label.startsWith("Receiving response") === true;
    if (liveStep && liveStep.ok === false && !receiving) {
      return {
        label: t("Retrying after a tool error…"),
        target: agentStepTarget(liveStep),
        mood: "error",
      };
    }
    if (liveLog && (!liveStep || receiving || liveLog.level === "model")) {
      const isModel = liveLog.level === "model";
      return {
        label: t(liveLog.label),
        target: isModel
          ? receiving
            ? liveLog.detail ?? ""
            : `${t("Waiting for model response")} · ${waitSeconds}s`
          : liveLog.detail ?? "",
        mood:
          liveLog.level === "error"
            ? "error"
            : receiving
              ? "writing"
              : isModel
                ? "thinking"
                : "working",
      };
    }
    if (!liveStep) {
      return {
        label: t("Understanding your request…"),
        target: "",
        mood: "thinking",
      };
    }
    const target = agentStepTarget(liveStep);
    const labels: Record<string, string> = {
      list_files: t("Listing project files…"),
      search_code: t("Searching the project…"),
      read_file: t("Reading a file…"),
      find_in_file: t("Searching inside a file…"),
      count_matches: t("Counting matches…"),
      json_query: t("Inspecting JSON…"),
      find_symbols: t("Searching symbols…"),
      sqlite_query: t("Querying SQLite…"),
      csv_query: t("Querying CSV…"),
      git_blame: t("Reading git blame…"),
      write_file: t("Editing a file…"),
      replace_in_file: t("Editing a file…"),
      run_command: t("Running a command…"),
      finish: t("Writing the answer…"),
      invalid: t("Thinking…"),
    };
    return {
      label: labels[liveStep.action] ?? t("Thinking…"),
      target,
      mood: liveStep.ok === false ? "error" : agentMoodForAction(liveStep.action),
    };
  })();

  useEffect(() => {
    const element = workflowScrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [chatMessages, chatLiveSteps, chatBusy, rightTab, chatLiveLogs]);

  useEffect(() => {
    if (!chatBusy) {
      setWaitSeconds(0);
      return;
    }
    const started = Date.now();
    setWaitSeconds(0);
    const timer = window.setInterval(
      () => setWaitSeconds(Math.floor((Date.now() - started) / 1000)),
      1_000,
    );
    return () => window.clearInterval(timer);
  }, [chatBusy]);

  useEffect(() => {
    setPathOverrides({});
    setDeletedPaths(new Set());
  }, [analysis.createdAt]);

  useEffect(() => {
    if (previewPath && !htmlFiles.includes(previewPath)) {
      setPreviewPath(htmlFiles[0] ?? "");
    }
  }, [analysis.id, htmlFiles, previewPath]);

  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      try {
        const status = await api.indexStatus(analysis.id);
        if (!cancelled) setIndexStatus(status);
      } catch {
        // index status is optional
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 3_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [analysis.id, analysis.createdAt]);

  useEffect(() => {
    setExpanded(new Set(collectFolderPaths(tree, 50)));
    setOpenTabs([]);
    setActiveFile(null);
    setContents({});
    setSavedContents({});
    setTestResult(null);
    setTestGenResult(null);
    setAnalysisStale(false);
    setError(null);
    setMessage(null);
    setTestDiscovery(null);
    setLivePreviewUrl("");
    setExtraHtmlFiles([]);
    setPreviewPath(
      analysis.files.find((file) => file.path === "index.html")?.path ??
        analysis.files.find((file) => /(^|\/)index\.html?$/i.test(file.path))?.path ??
        analysis.files.find((file) => /\.html?$/i.test(file.path))?.path ??
        "",
    );
    setPreviewKey((value) => value + 1);
    api
      .tests(analysis.id)
      .then((discovery) => {
        setTestDiscovery(discovery);
        setTestCommand(discovery.commands[0] ?? "");
      })
      .catch(() => setTestDiscovery(null));
    const pending = pendingOpenFileRef.current;
    pendingOpenFileRef.current = null;
    if (pending) {
      void openFile(pending, true);
      return;
    }
    if (keepRightTabRef.current) {
      keepRightTabRef.current = false;
      return;
    }
    const initial =
      analysis.files.find((file) =>
        /(^|\/)(public\/index|index|main|app|server|bootstrap|artisan|manage)\.(php|py|ts|tsx|js|jsx)$/i.test(
          file.path,
        ),
      ) ?? analysis.files[0];
    if (initial) {
      void openFile(initial.path);
      setRightTab("preview");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analysis.id, analysis.createdAt]);

  useEffect(() => {
    if (!modelPickerOpen) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === "Escape") setModelPickerOpen(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [modelPickerOpen]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void saveFile();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFile, contents]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey;
      if (!mod || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === "p") {
        event.preventDefault();
        setQuickOpen(event.shiftKey ? "commands" : "files");
        return;
      }
      if (key === "f" && event.shiftKey) {
        event.preventDefault();
        setQuickOpen("search");
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const quickSearch = useCallback(
    async (term: string) => {
      const response = await api.search(analysis.id, term, 30).catch(() => null);
      return response?.results ?? [];
    },
    [analysis.id],
  );

  function definitionAtCursor() {
    const view = editorViewRef.current;
    if (!view || !activeFile) return;
    const pos = view.state.selection.main.head;
    const line = view.state.doc.lineAt(pos);
    void api.lsp
      .definition(
        analysis.id,
        activeFile,
        line.number,
        pos - line.from + 1,
        view.state.doc.toString(),
      )
      .then((result) => {
        const location = result.locations[0];
        if (location) {
          void openFileAt(location.filePath, location.line, location.character);
        }
      })
      .catch(() => undefined);
  }

  function referencesAtCursor() {
    const view = editorViewRef.current;
    if (!view || !activeFile) return;
    const pos = view.state.selection.main.head;
    const line = view.state.doc.lineAt(pos);
    void api.lsp
      .references(
        analysis.id,
        activeFile,
        line.number,
        pos - line.from + 1,
        view.state.doc.toString(),
      )
      .then((result) => {
        setReferenceLocations(result.locations);
        setQuickOpenNonce((value) => value + 1);
        setQuickOpen("locations");
      })
      .catch(() => undefined);
  }

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      const details = rightMoreRef.current;
      if (details?.open && !details.contains(event.target as Node)) {
        details.removeAttribute("open");
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") rightMoreRef.current?.removeAttribute("open");
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const hasRunningJobs = jobs.some((job) => job.status === "running");
  const incompleteTasks =
    taskQueue?.tasks.filter((task) => task.status !== "done") ?? [];
  const budgetBlocked = taskQueue?.tasks.some((task) =>
    /hard cost cap|not enough lifetime budget|retry refused/i.test(task.notes ?? ""),
  ) ?? false;
  const showContinueBanner = Boolean(
    taskQueue && taskQueue.status !== "running" && incompleteTasks.length > 0 && !chatBusy,
  );
  // Right-panel tabs stay hidden until they have something to show; the
  // "more" menu still exposes them on demand.
  const showRunTab = rightTab === "run" || Boolean(runResult) || hasRunningJobs;
  const showChangesTab =
    rightTab === "changes" || (agentChangeReport?.summary.changedFiles ?? 0) > 0;

  useEffect(() => {
    void refreshJobs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analysis.id]);

  useEffect(() => {
    if (
      !consoleOpen &&
      bottomTab !== "jobs" &&
      !hasRunningJobs &&
      !chatBusy &&
      rightTab !== "preview" &&
      rightTab !== "progress" &&
      !livePreviewUrl
    ) {
      return;
    }
    const tick = async () => {
      if (jobsTickRef.current) return;
      jobsTickRef.current = true;
      try {
        await refreshJobs();
      } finally {
        jobsTickRef.current = false;
      }
    };
    void tick();
    const timer = window.setInterval(() => void tick(), 2000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [consoleOpen, bottomTab, analysis.id, hasRunningJobs, chatBusy, rightTab, livePreviewUrl]);

  // Keep the legacy consoleOpen flag and the new footer tab in sync.
  useEffect(() => {
    if (consoleOpen && footerTab !== "console") setFooterTab("console");
    else if (!consoleOpen && footerTab === "console") setFooterTab("chat");
  }, [consoleOpen, footerTab]);

  useEffect(() => {
    localStorage.setItem("cie:studio-footer-height", String(Math.round(footerHeight)));
  }, [footerHeight]);

  useEffect(() => {
    if (footerTab !== "git") return;
    let cancelled = false;
    setFooterGitBusy(true);
    setFooterGitError(null);
    void api
      .gitStatus(analysis.id)
      .then((status) => {
        if (!cancelled) setFooterGit(status);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setFooterGitError(
            error instanceof Error ? error.message : t("Could not load Git status."),
          );
        }
      })
      .finally(() => {
        if (!cancelled) setFooterGitBusy(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [footerTab, analysis.id, footerGitRefresh]);

  function startFooterResize(event: ReactPointerEvent<HTMLDivElement>) {
    event.preventDefault();
    footerDragRef.current = { startY: event.clientY, startHeight: footerHeight };
    const onMove = (moveEvent: PointerEvent) => {
      const drag = footerDragRef.current;
      if (!drag) return;
      const next = Math.min(
        window.innerHeight * 0.75,
        Math.max(180, drag.startHeight + drag.startY - moveEvent.clientY),
      );
      setFooterHeight(next);
    };
    const onUp = () => {
      footerDragRef.current = null;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  function openSettings(tab: SettingsTab, addModel = false) {
    onOpenSettings?.(tab, addModel);
  }

  async function openFile(filePath: string, force = false) {
    setPendingLine(null);
    const previewOnly = /\.(?:pdf|png|jpe?g|gif|webp|avif|bmp|tiff|svg|ico|mp4|webm|mov|mp3|wav|ogg|flac|m4a|woff2?|ttf|otf|eot)$/i.test(
      filePath,
    );
    setActiveFile(filePath);
    setRightTab(previewOnly ? "preview" : filePath);
    setOpenTabs((current) => (current.includes(filePath) ? current : [...current, filePath]));
    if (previewOnly) return;
    if (!force && contents[filePath] !== undefined) return;
    const token = ++requestRef.current;
    setFileLoading(true);
    setError(null);
    try {
      const result = await api.fileContent(analysis.id, filePath);
      if (token !== requestRef.current) return;
      setContents((current) => ({ ...current, [filePath]: result.content }));
      setSavedContents((current) => ({ ...current, [filePath]: result.content }));
    } catch (requestError) {
      if (token === requestRef.current) {
        setError(requestError instanceof Error ? requestError.message : t("Could not open the file"));
      }
    } finally {
      if (token === requestRef.current) setFileLoading(false);
    }
  }

  async function openFileAt(filePath: string, line?: number, character?: number) {
    await openFile(filePath);
    if (line && line > 0) setPendingLine(line);
    setPendingCharacter(character && character > 0 ? character : null);
  }

  function closeTab(filePath: string) {
    setOpenTabs((current) => {
      const next = current.filter((path) => path !== filePath);
      if (activeFile === filePath) {
        const fallback = next[next.length - 1] ?? null;
        setActiveFile(fallback);
        setRightTab(fallback ?? "preview");
      }
      return next;
    });
  }

  function startRename(filePath: string) {
    setRenameDraft(filePath);
    setFileAction({ type: "rename", path: filePath });
  }

  function startDelete(filePath: string) {
    setFileAction({ type: "delete", path: filePath });
  }

  async function formatActiveFile() {
    if (!activeFile || formatting) return;
    setFormatting(true);
    setError(null);
    setMessage(null);
    try {
      const result = await api.formatFile(analysis.id, activeFile);
      if (result.command === undefined || result.exitCode !== 0) {
        setError(result.stderr || result.stdout || t("No formatter was detected for this file type."));
        return;
      }
      setContents((current) => ({ ...current, [result.filePath]: result.content }));
      setSavedContents((current) => ({ ...current, [result.filePath]: result.content }));
      setMessage(
        result.formatted
          ? t("Formatted {path}", { path: result.filePath })
          : t("{path} was already formatted", { path: result.filePath }),
      );
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("Could not format the file."));
    } finally {
      setFormatting(false);
    }
  }

  async function applyRename() {
    if (!fileAction || fileActionBusy) return;
    const from = fileAction.path;
    const to = renameDraft.trim().replace(/^\/+/, "");
    if (!to || to === from) {
      setFileAction(null);
      return;
    }
    setFileActionBusy(true);
    setError(null);
    try {
      const result = await api.renamePath(analysis.id, from, to);
      const remap = (value: string) =>
        value === from || value.startsWith(`${from}/`) ? result.to + value.slice(from.length) : value;
      setOpenTabs((current) => current.map(remap));
      setActiveFile((current) => (current ? remap(current) : current));
      setRightTab((current) => (current === "preview" ? current : remap(current)));
      setContents((current) => {
        const next: Record<string, string> = {};
        for (const [key, value] of Object.entries(current)) next[remap(key)] = value;
        return next;
      });
      setSavedContents((current) => {
        const next: Record<string, string> = {};
        for (const [key, value] of Object.entries(current)) next[remap(key)] = value;
        return next;
      });
      setPathOverrides((current) => ({ ...current, [from]: result.to }));
      setAnalysisStale(true);
      setMessage(t("Renamed to {path}", { path: result.to }));
      setFileAction(null);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("Could not rename the path"));
    } finally {
      setFileActionBusy(false);
    }
  }

  async function applyDelete() {
    if (!fileAction || fileActionBusy) return;
    const target = fileAction.path;
    setFileActionBusy(true);
    setError(null);
    try {
      await api.deletePath(analysis.id, target);
      const isUnder = (value: string) => value === target || value.startsWith(`${target}/`);
      setOpenTabs((current) => current.filter((path) => !isUnder(path)));
      if (activeFile && isUnder(activeFile)) {
        setActiveFile(null);
        setRightTab("preview");
      }
      setContents((current) => {
        const next = { ...current };
        for (const key of Object.keys(next)) if (isUnder(key)) delete next[key];
        return next;
      });
      setSavedContents((current) => {
        const next = { ...current };
        for (const key of Object.keys(next)) if (isUnder(key)) delete next[key];
        return next;
      });
      setDeletedPaths((current) => new Set([...current, target]));
      setAnalysisStale(true);
      setMessage(t("Deleted {path}", { path: target }));
      setFileAction(null);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("Could not delete the path"));
    } finally {
      setFileActionBusy(false);
    }
  }

  async function saveFile() {
    if (!activeFile || saving) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const content = contents[activeFile] ?? "";
      const written = await api.writeFile(analysis.id, activeFile, content);
      let finalContent = content;
      let formatNote = "";
      setAnalysisStale(true);

      if (autoFormat) {
        const formatted = await api.formatFile(analysis.id, activeFile).catch(() => null);
        if (!formatted || formatted.command === undefined) {
          formatNote = t("No formatter was detected.");
        } else if (formatted.exitCode === 0) {
          finalContent = formatted.content;
          setContents((current) => ({ ...current, [activeFile]: formatted.content }));
          setSavedContents((current) => ({ ...current, [activeFile]: formatted.content }));
          formatNote = formatted.formatted ? t("Formatted on save.") : "";
        } else {
          setError(
            t("Saved, but formatting failed: {message}", {
              message: formatted.stderr || formatted.stdout || t("unknown formatter error"),
            }),
          );
        }
      }

      setSavedContents((current) => ({ ...current, [activeFile]: finalContent }));
      setMessage(
        `${written.backupPath
          ? t("Saved. A local backup was created before writing.")
          : t("Saved.")}${formatNote ? ` ${formatNote}` : ""}`,
      );
      if (autoSyntax && activeFile) {
        void runSyntaxCheck(activeFile);
      }
      const typecheck = analysis.tooling?.typecheckCommands?.[0];
      if (autoCheck && typecheck) {
        void runCheck(typecheck);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("Could not save the file"));
    } finally {
      setSaving(false);
    }
  }

  function flushCheckOutput() {
    if (checkFlushRef.current != null) {
      window.clearTimeout(checkFlushRef.current);
      checkFlushRef.current = null;
    }
    setCheckOutput(checkOutputRef.current);
  }

  function pushCheckOutput(chunk: string) {
    checkOutputRef.current += chunk;
    if (checkFlushRef.current == null) {
      checkFlushRef.current = window.setTimeout(() => {
        checkFlushRef.current = null;
        setCheckOutput(checkOutputRef.current);
      }, 80);
    }
  }

  function stopCheck() {
    checkAbortRef.current?.abort();
  }

  async function runSyntaxCheck(filePath = activeFile, openPanel = false) {
    if (!filePath || syntaxBusy) return;
    setSyntaxBusy(true);
    setError(null);
    try {
      const result = await api.checkSyntax(analysis.id, filePath);
      if (!result.supported && !openPanel) return;
      if (openPanel || !result.ok) {
        setCheckCommand(result.command ?? "syntax check");
        setCheckOutput(
          result.output ||
            (result.ok ? t("No syntax errors.") : t("Syntax check failed.")),
        );
        setCheckResult({
          command: result.command ?? "syntax check",
          cwd: ".",
          exitCode: result.exitCode,
          stdout: result.output,
          stderr: "",
          durationMs: 0,
          timedOut: false,
          truncated: false,
        });
        setBottomTab("checks");
        setConsoleOpen(true);
      }
      if (!result.ok) setError(result.output || t("Syntax check failed."));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("Syntax check failed."));
    } finally {
      setSyntaxBusy(false);
    }
  }

  async function scanDuplicates() {
    if (duplicationBusy) return;
    setDuplicationBusy(true);
    setError(null);
    try {
      const report = await api.scanDuplications(analysis.id, 6);
      setDuplication(report);
      setBottomTab("checks");
      setConsoleOpen(true);
      setMessage(
        t("{blocks} duplicate blocks · {lines} duplicated lines", {
          blocks: report.blocks.length,
          lines: report.duplicatedLines,
        }),
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : t("Duplication scan failed."),
      );
    } finally {
      setDuplicationBusy(false);
    }
  }

  async function runCheck(command: string) {
    const trimmed = command.trim();
    if (!trimmed || checkBusy) return;
    setBottomTab("checks");
    setConsoleOpen(true);
    setCheckBusy(true);
    setCheckCommand(trimmed);
    setCheckOutput("");
    setCheckResult(null);
    checkOutputRef.current = "";
    setError(null);
    const controller = new AbortController();
    checkAbortRef.current = controller;
    try {
      await api.runCommandStream(
        analysis.id,
        trimmed,
        { timeoutMs: 10 * 60_000 },
        (event) => {
          if (event.type === "stdout" || event.type === "stderr") {
            pushCheckOutput(event.chunk);
          } else if (event.type === "exit") {
            setCheckResult(event.result);
          } else if (event.type === "error") {
            setError(event.message);
            pushCheckOutput(`\n${event.message}\n`);
          }
        },
        controller.signal,
      );
    } catch (requestError) {
      if (controller.signal.aborted) {
        pushCheckOutput(`\n${t("Stopped by the user.")}\n`);
      } else {
        setError(requestError instanceof Error ? requestError.message : t("Check failed to start"));
      }
    } finally {
      checkAbortRef.current = null;
      setCheckBusy(false);
      flushCheckOutput();
    }
  }

  function updateTerminal(id: string, patch: Partial<TerminalSession>) {
    setTerminals((current) => current.map((terminal) => (terminal.id === id ? { ...terminal, ...patch } : terminal)));
  }

  function flushTerminalOutput(id: string) {
    if (terminalFlushRef.current[id] != null) {
      window.clearTimeout(terminalFlushRef.current[id] ?? undefined);
      terminalFlushRef.current[id] = null;
    }
    updateTerminal(id, { output: terminalOutputRef.current[id] ?? "" });
  }

  function pushTerminalOutput(id: string, chunk: string) {
    terminalOutputRef.current[id] = (terminalOutputRef.current[id] ?? "") + chunk;
    if (terminalFlushRef.current[id] == null) {
      terminalFlushRef.current[id] = window.setTimeout(() => {
        terminalFlushRef.current[id] = null;
        updateTerminal(id, { output: terminalOutputRef.current[id] ?? "" });
      }, 80);
    }
  }

  function newTerminal() {
    const session = createTerminalSession();
    setTerminals((current) => [...current, session]);
    setActiveTerminalId(session.id);
  }

  async function newShellTerminal() {
    const session = createTerminalSession(undefined, "shell");
    setTerminals((current) => [...current, session]);
    setActiveTerminalId(session.id);
    setBottomTab("terminal");
    setConsoleOpen(true);
    try {
      const info = await api.terminals.create(analysis.id);
      updateTerminal(session.id, { serverId: info.id, shellStatus: "running" });
    } catch (requestError) {
      updateTerminal(session.id, { shellStatus: "exited" });
      setError(
        requestError instanceof Error ? requestError.message : t("Could not start the interactive shell."),
      );
    }
  }

  function closeTerminal(id: string) {
    if (agentTerminalRef.current === id) agentTerminalRef.current = null;
    const session = terminals.find((terminal) => terminal.id === id);
    if (session?.kind === "shell" && session.serverId) {
      void api.terminals.close(analysis.id, session.serverId).catch(() => {
        // session may already be gone
      });
    }
    terminalAbortRef.current[id]?.abort();
    terminalAbortRef.current[id] = null;
    setTerminals((current) => {
      const next = current.filter((terminal) => terminal.id !== id);
      if (next.length === 0) {
        const fresh = createTerminalSession();
        setActiveTerminalId(fresh.id);
        return [fresh];
      }
      setActiveTerminalId((active) => (active === id ? next[next.length - 1].id : active));
      return next;
    });
  }

  function stopTerminal(id: string) {
    const session = terminals.find((terminal) => terminal.id === id);
    if (session?.kind === "shell" && session.serverId) {
      void api.terminals.interrupt(analysis.id, session.serverId).catch((error: unknown) => {
        setError(error instanceof Error ? error.message : t("Could not interrupt the interactive shell."));
      });
      return;
    }
    terminalAbortRef.current[id]?.abort();
  }

  function rememberCommand(command: string) {
    const trimmed = command.trim();
    if (!trimmed) return;
    setCommandHistory((current) => {
      const next = [trimmed, ...current.filter((item) => item !== trimmed)].slice(0, 50);
      localStorage.setItem(`cie:studio-command-history:${analysis.id}`, JSON.stringify(next));
      return next;
    });
    commandHistoryIndexRef.current = -1;
  }

  function toggleCommandFavorite(command: string) {
    const trimmed = command.trim();
    if (!trimmed) return;
    setCommandFavorites((current) => {
      const next = current.includes(trimmed)
        ? current.filter((item) => item !== trimmed)
        : [trimmed, ...current].slice(0, 30);
      localStorage.setItem(`cie:studio-command-favorites:${analysis.id}`, JSON.stringify(next));
      return next;
    });
  }

  function navigateCommandHistory(direction: 1 | -1) {
    if (commandHistory.length === 0 || !activeTerminal) return;
    const nextIndex = Math.max(
      -1,
      Math.min(commandHistory.length - 1, commandHistoryIndexRef.current + direction),
    );
    commandHistoryIndexRef.current = nextIndex;
    updateTerminal(activeTerminal.id, {
      command: nextIndex < 0 ? "" : commandHistory[nextIndex],
    });
  }

  function appendAgentTerminal(step: AiAgentStep) {
    if (step.action !== "run_command") return;
    let id = agentTerminalRef.current;
    if (!id) {
      const session = createTerminalSession(t("Agent"));
      id = session.id;
      agentTerminalRef.current = id;
      setTerminals((current) => [...current, session]);
    }
    const command = typeof step.args.command === "string" ? step.args.command : "";
    const chunk = `$ ${command}\n${step.observation}\n\n`;
    terminalOutputRef.current[id] = `${terminalOutputRef.current[id] ?? ""}${chunk}`;
    updateTerminal(id, { output: terminalOutputRef.current[id], command, result: null });
    const exitMatch = step.observation.match(/Exit:\s*(-?\d+|—)/);
    const durationMatch = step.observation.match(/Duration:\s*(\d+)\s*ms/i);
    setRunResult({
      command,
      cwd: typeof step.args.cwd === "string" ? step.args.cwd : ".",
      output: step.observation.slice(0, 200_000),
      exitCode: exitMatch && exitMatch[1] !== "—" ? Number(exitMatch[1]) : null,
      durationMs: durationMatch ? Number(durationMatch[1]) : 0,
      source: "agent",
      at: new Date().toISOString(),
    });
    // The editor's own commands must be visible without opening the chat log:
    // keep the terminal tab in front and append there.
    setBottomTab("terminal");
    setConsoleOpen(true);
    if (htmlFiles.length === 0 && !livePreviewUrl) setRightTab("run");
  }

  /**
   * A dropped browser connection (sleep, screen lock, reload) must not look
   * like a Python/runtime failure. Refresh the server-side queue silently and
   * let the task loop finish without asking the user to restart it.
   */
  function resumeTaskQueueSilently() {
    if (resumePollRef.current != null) window.clearTimeout(resumePollRef.current);
    let attempts = 0;
    const tick = async () => {
      attempts += 1;
      const response = await api.tasks.get(analysis.id).catch(() => null);
      if (response?.queue) {
        setTaskQueue(response.queue);
        const active = response.queue.tasks.some(
          (task) => task.status === "in_progress" || task.status === "pending",
        );
        if (!active) {
          resumePollRef.current = null;
          return;
        }
      }
      if (attempts >= 120 || !analysis) {
        resumePollRef.current = null;
        return;
      }
      resumePollRef.current = window.setTimeout(() => void tick(), 3_000);
    };
    resumePollRef.current = window.setTimeout(() => void tick(), 3_000);
  }

  async function runCommand(nextCommand?: string, terminalId?: string) {
    const id = terminalId ?? activeTerminalId;
    const session = terminals.find((terminal) => terminal.id === id);
    if (!session || session.busy) return;
    const trimmed = (nextCommand ?? session.command).trim();
    if (!trimmed) return;
    rememberCommand(trimmed);
    updateTerminal(id, { command: trimmed, output: "", result: null, busy: true });
    setRunResult({
      command: trimmed,
      cwd: ".",
      output: "",
      exitCode: null,
      durationMs: 0,
      source: "manual",
      at: new Date().toISOString(),
    });
    if (htmlFiles.length === 0 && !livePreviewUrl) setRightTab("run");
    setBottomTab("terminal");
    setError(null);
    terminalOutputRef.current[id] = "";
    const controller = new AbortController();
    terminalAbortRef.current[id] = controller;
    try {
      await api.runCommandStream(
        analysis.id,
        trimmed,
        { timeoutMs: 10 * 60_000 },
        (event) => {
          if (event.type === "stdout" || event.type === "stderr") {
            pushTerminalOutput(id, event.chunk);
            setRunResult((current) =>
              current && current.command === trimmed
                ? { ...current, output: (current.output + event.chunk).slice(0, 200_000) }
                : current,
            );
          } else if (event.type === "exit") {
            updateTerminal(id, { result: event.result });
            setRunResult((current) =>
              current && current.command === trimmed
                ? {
                    ...current,
                    output: `${event.result.stdout}${event.result.stderr ? `\n${event.result.stderr}` : ""}`.slice(
                      0,
                      200_000,
                    ),
                    exitCode: event.result.exitCode,
                    durationMs: event.result.durationMs,
                  }
                : current,
            );
          } else if (event.type === "error") {
            setError(event.message);
            pushTerminalOutput(id, `\n${event.message}\n`);
            setRunResult((current) =>
              current && current.command === trimmed
                ? { ...current, output: `${current.output}\n${event.message}` }
                : current,
            );
          }
        },
        controller.signal,
      );
    } catch (requestError) {
      if (controller.signal.aborted) {
        pushTerminalOutput(id, `\n${t("Stopped by the user.")}\n`);
      } else {
        setError(requestError instanceof Error ? requestError.message : t("Command failed to start"));
      }
    } finally {
      terminalAbortRef.current[id] = null;
      updateTerminal(id, { busy: false });
      flushTerminalOutput(id);
    }
  }

  async function buildIndex() {
    try {
      const status = await api.buildIndex(analysis.id);
      setIndexStatus(status);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("Could not start the index build."));
    }
  }

  async function runIndexSearch(nextQuery = indexQuery) {
    const query = nextQuery.trim();
    if (!query) return;
    setIndexSearchBusy(true);
    try {
      const result = await api.searchIndex(analysis.id, query, 30);
      setIndexResults(result.results);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("Index search failed."));
    } finally {
      setIndexSearchBusy(false);
    }
  }

  async function refreshJobs() {
    try {
      const result = await api.processes.list(analysis.id);
      setJobs(result.jobs);
      for (const job of result.jobs) {
        const read = await api.processes.read(analysis.id, job.id, jobOffsetsRef.current[job.id] ?? 0);
        if (read.output) {
          jobOffsetsRef.current[job.id] = read.offset;
          setJobOutputs((current) => ({
            ...current,
            [job.id]: (current[job.id] ?? "") + read.output,
          }));
        }
      }
    } catch (requestError) {
      setJobError(requestError instanceof Error ? requestError.message : t("Could not load background jobs."));
    }
  }

  async function startBackgroundCommand(commandText?: string, autoRestart = false) {
    const text = (commandText ?? activeTerminal?.command ?? "").trim();
    if (!text) return;
    rememberCommand(text);
    setJobError(null);
    try {
      const job = await api.processes.start(analysis.id, text, undefined, autoRestart);
      setJobs((current) => [job, ...current]);
      jobOffsetsRef.current[job.id] = 0;
      setJobOutputs((current) => ({ ...current, [job.id]: "" }));
      setBottomTab("jobs");
      setConsoleOpen(true);
    } catch (requestError) {
      setJobError(requestError instanceof Error ? requestError.message : t("Could not start background job."));
    }
  }

  async function stopJob(jobId: string) {
    try {
      const job = await api.processes.stop(analysis.id, jobId);
      setJobs((current) => current.map((item) => (item.id === jobId ? job : item)));
    } catch (requestError) {
      setJobError(requestError instanceof Error ? requestError.message : t("Could not stop background job."));
    }
  }

  async function removeJob(jobId: string) {
    try {
      await api.processes.remove(analysis.id, jobId);
      setJobs((current) => current.filter((item) => item.id !== jobId));
      setJobOutputs((current) => {
        const next = { ...current };
        delete next[jobId];
        return next;
      });
    } catch (requestError) {
      setJobError(requestError instanceof Error ? requestError.message : t("Could not remove background job."));
    }
  }

  async function inspectPreview() {
    if (browserCheckBusy) return;
    const target = effectivePreviewPath || htmlFiles[0] || "index.html";
    setBrowserCheckBusy(true);
    setBrowserCheckError(null);
    setLiveArmed(liveBrowser);
    setLiveFrameReady(false);
    setLiveFrameKey((value) => value + 1);
    setRightTab("preview");
    try {
      const result = await api.browserCheck(analysis.id, {
        path: target,
        mobile: false,
        screenshot: true,
        live: liveBrowser,
      });
      setBrowserCheck(result);
      setBottomTab("checks");
      setConsoleOpen(true);
    } catch (requestError) {
      setBrowserCheckError(
        requestError instanceof Error ? requestError.message : t("Browser check failed."),
      );
    } finally {
      setBrowserCheckBusy(false);
    }
  }

  async function checkGame() {
    if (browserCheckBusy) return;
    setBrowserCheckBusy(true);
    setBrowserCheckError(null);
    try {
      setLiveArmed(liveBrowser);
      setLiveFrameReady(false);
      setLiveFrameKey((value) => value + 1);
      setRightTab("preview");
      const result = await api.gameCheck(analysis.id, {
        path: effectivePreviewPath || htmlFiles[0] || "index.html",
        url: livePreviewUrl || undefined,
        screenshot: true,
        live: liveBrowser,
      });
      setBrowserCheck(result.check);
      setGameEngine(result.engine);
      setBottomTab("checks");
      setConsoleOpen(true);
    } catch (requestError) {
      setBrowserCheckError(
        requestError instanceof Error ? requestError.message : t("Game check failed."),
      );
    } finally {
      setBrowserCheckBusy(false);
    }
  }

  async function runTests(command = testCommand) {
    if (testBusy) return;
    const trimmed = command.trim();
    if (!trimmed) return;
    setTestCommand(trimmed);
    setTestBusy(true);
    setError(null);
    setTestResult(null);
    setTestOutput("");
    const controller = new AbortController();
    testAbortRef.current = controller;
    let result: TestRunResult | null = null;
    try {
      await api.runTestsStream(
        analysis.id,
        trimmed,
        { timeoutSeconds: testTimeout },
        (event) => {
          if (event.type === "output") {
            setTestOutput((current) => `${current}${event.chunk}`.slice(-240_000));
          } else if (event.type === "done") {
            result = event.result;
          } else if (event.type === "error") {
            setError(event.message);
          }
        },
        controller.signal,
      );
      if (result) setTestResult(result);
    } catch (requestError) {
      if (controller.signal.aborted) {
        setMessage(t("Test run stopped."));
      } else {
        setError(requestError instanceof Error ? requestError.message : t("Test run failed to start"));
      }
    } finally {
      testAbortRef.current = null;
      setTestBusy(false);
    }
  }

  function stopTests() {
    testAbortRef.current?.abort();
  }

  function testFailuresPrompt(): string {
    if (!testResult) return "";
    const output = `${testResult.stdout}\n${testResult.stderr}`.trim();
    const failures = testResult.failures
      .slice(0, 12)
      .map((failure) => {
        const location = failure.file
          ? ` (${failure.file}${failure.line ? `:${failure.line}` : ""})`
          : "";
        return `- ${failure.name}${location}${failure.message ? `: ${failure.message}` : ""}`;
      })
      .join("\n");
    return [
      `Tests failed. Command: ${testResult.command}`,
      `Summary: ${testResult.summary.passed} passed, ${testResult.summary.failed} failed, ${testResult.summary.skipped} skipped.`,
      failures ? `Failures:\n${failures}` : "",
      `Output (tail):\n${output.slice(-4000)}`,
      "Find the root cause, fix the code, and rerun the tests.",
    ]
      .filter(Boolean)
      .join("\n\n");
  }

  async function generateTests() {
    if (!active || !activeFile || testGenBusy) return;
    setTestGenBusy(true);
    setError(null);
    setTestGenResult(null);
    try {
      const result = await api.ai.generateTests(
        analysis.id,
        activeFile,
        testDiscovery?.framework,
        testGenInstruction.trim(),
        active.provider,
        active.model,
      );
      setTestGenResult(result);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("AI test generation failed"));
    } finally {
      setTestGenBusy(false);
    }
  }

  async function decidePermission(decision: AiPermissionDecision) {
    if (!permissionRequest) return;
    const request = permissionRequest;
    setPermissionBusy(true);
    try {
      await api.ai.resolvePermission(analysis.id, request.requestId, decision);
      if (decision === "always") {
        if (request.kind === "write") setAgentAllowWrite(true);
        else setAgentAllowCommands(true);
      }
      setPermissionQueue((queue) => queue.filter((item) => item.requestId !== request.requestId));
    } catch (requestError) {
      // Keep the request in the queue: a transient network error must not leave
      // the server waiting for a decision it can no longer receive.
      setError(
        requestError instanceof Error
          ? requestError.message
          : t("Could not send the permission decision. Try again."),
      );
    } finally {
      setPermissionBusy(false);
    }
  }

  async function refreshAgentFiles(paths: string[]) {
    if (paths.length === 0) return;
    setAnalysisStale(true);
    const newHtmlFiles = paths.filter((path) => /\.html?$/i.test(path));
    if (newHtmlFiles.length > 0) {
      const entry =
        newHtmlFiles.find((path) => /(^|\/)index\.html?$/i.test(path)) ?? newHtmlFiles[0];
      setExtraHtmlFiles((current) => [...new Set([...current, ...newHtmlFiles])]);
      setPreviewPath((current) => {
        if (current && /\.html?$/i.test(current)) return current;
        return entry;
      });
      // A build started from a README-only project leaves README active; the
      // preview then renders that markdown instead of the new app. Move the
      // active tab to the entry HTML so the first preview shows the app.
      setActiveFile((current) => {
        if (current && !/\.(?:md|mdx)$/i.test(current)) return current;
        return entry;
      });
      setPreviewKey((value) => value + 1);
      setRightTab("preview");
    }
    const refreshed = await Promise.all(
      paths.map(async (changedPath) => {
        const file = await api.fileContent(analysis.id, changedPath).catch(() => null);
        return file ? ([changedPath, file] as const) : null;
      }),
    );
    setContents((current) => {
      const next = { ...current };
      for (const entry of refreshed) if (entry) next[entry[0]] = entry[1].content;
      return next;
    });
    setSavedContents((current) => {
      const next = { ...current };
      for (const entry of refreshed) if (entry) next[entry[0]] = entry[1].content;
      return next;
    });
    setOpenTabs((current) => [...new Set([...current, ...paths])]);
  }

  function isVisualChange(files: string[]): boolean {
    return files.some((file) => /\.(?:html?|css|jsx?|tsx?|vue|svelte|php)$/i.test(file));
  }

  async function refreshChangeReport(openChanges = true) {
    setChangeReportBusy(true);
    setChangeReportError(null);
    try {
      const { report, analysis: next } = await api.changes(analysis.id);
      setAgentChangeReport(report);
      setSelectedChangePath(report.files[0]?.path ?? "");
      if (onAnalysisLoaded) {
        keepRightTabRef.current = true;
        onAnalysisLoaded(next);
      } else {
        onRescan();
      }
      if (openChanges) setRightTab("changes");
    } catch (requestError) {
      setChangeReportError(
        requestError instanceof Error ? requestError.message : t("Could not build the change report."),
      );
    } finally {
      setChangeReportBusy(false);
    }
  }

  async function undoChange(filePath: string) {
    if (undoBusy) return;
    const ok = window.confirm(
      t("Restore the latest editor backup for {file}?", { file: filePath }),
    );
    if (!ok) return;
    setUndoBusy(true);
    setChangeReportError(null);
    try {
      await api.restoreFile(analysis.id, filePath);
      await refreshAgentFiles([filePath]);
      setAgentChangeReport(null);
      setSelectedChangePath("");
      onRescan();
    } catch (requestError) {
      setChangeReportError(
        requestError instanceof Error ? requestError.message : t("Could not restore the backup."),
      );
    } finally {
      setUndoBusy(false);
    }
  }

  async function editProjectRules() {
    const target = projectRuleFiles[0] ?? "AGENTS.md";
    if (projectRuleFiles.length === 0) {
      const stack = analysis.frameworks?.length
        ? analysis.frameworks.join(", ")
        : analysis.tooling?.ecosystems?.join(", ") || "Describe the stack";
      const starter = [
        "# AGENTS.md",
        "",
        "## Stack",
        `- ${stack}`,
        "",
        "## Rules",
        "- Prefer existing project patterns and keep changes scoped.",
        "- Run the detected tests/build before finishing.",
        "- Ask before adding a new dependency or changing public behavior.",
        "",
      ].join("\n");
      try {
        await api.writeFile(analysis.id, target, starter);
      } catch (requestError) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : t("Could not create AGENTS.md."),
        );
        return;
      }
    }
    await openFile(target);
    onRescan?.();
  }

  async function summarizeFullProject() {
    if (!active || summaryBusy) return;
    setSummaryBusy(true);
    setChatError(null);
    try {
      const result = await api.ai.summary(
        analysis.id,
        active.provider,
        active.model,
        false,
        locale,
      );
      const sections = [
        result.summary,
        result.architecture ? `${t("Architecture")}\n${result.architecture}` : "",
        result.keyFlows.length > 0 ? `${t("Key flows")}\n${result.keyFlows.map((flow) => `- ${flow}`).join("\n")}` : "",
        result.entryPoints.length > 0 ? `${t("Entry points")}\n${result.entryPoints.map((entry) => `- ${entry}`).join("\n")}` : "",
        result.risks.length > 0 ? `${t("Risks")}\n${result.risks.map((risk) => `- ${risk}`).join("\n")}` : "",
      ].filter(Boolean);
      setChatMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: sections.join("\n\n"),
          evidence: result.evidence.map((item) => ({ path: item.path, startLine: item.startLine })),
          tokenUsage: result.tokenUsage,
          provider: active?.provider,
          model: active?.model,
        },
      ]);
    } catch (requestError) {
      setChatError(requestError instanceof Error ? requestError.message : t("Project summary failed"));
    } finally {
      setSummaryBusy(false);
    }
  }

  function serializeChatMessages(messages: StudioChatMessage[]) {
    return messages
      .slice(-40)
      .map(({ role, content, note, evidence, tokenUsage, logs, plan, planPath, mode, provider, model, taskQueue, intent, changeReport, readMap, extraction, changedFiles }) => ({
        role,
        content,
        note,
        evidence,
        tokenUsage,
        logs: logs?.slice(-150),
        plan,
        planPath,
        mode,
        provider,
        model,
        taskQueue,
        intent,
        changeReport,
        readMap,
        extraction,
        changedFiles,
      }));
  }

  function scheduleServerChatSave() {
    if (!chatHydratedRef.current || skipChatSaveRef.current) return;
    chatDirtyRef.current = true;
    const version = chatSaveVersionRef.current + 1;
    chatSaveVersionRef.current = version;
    if (chatServerSaveRef.current) window.clearTimeout(chatServerSaveRef.current);
    chatServerSaveRef.current = window.setTimeout(() => {
      chatServerSaveRef.current = null;
      try {
        const tabs = JSON.parse(
          localStorage.getItem(`cie:studio-chat-tabs:${analysis.id}`) ?? "[]",
        ) as StudioChatTab[];
        if (!Array.isArray(tabs) || tabs.length === 0) return;
        const activeId =
          localStorage.getItem(`cie:studio-active-chat:${analysis.id}`) ?? tabs[0].id;
        const messages: Record<string, unknown[]> = {};
        for (const tab of tabs) {
          try {
            messages[tab.id] = JSON.parse(
              localStorage.getItem(`cie:studio-chat:${analysis.id}:${tab.id}`) ?? "[]",
            );
          } catch {
            messages[tab.id] = [];
          }
        }
        void api.projectChats
          .save(analysis.id, { version: 1, tabs, activeId, messages })
          .then((result) => {
            if (version !== chatSaveVersionRef.current) return;
            chatServerUpdatedAtRef.current = result.updatedAt ?? "";
            chatDirtyRef.current = false;
          })
          .catch(() => undefined);
      } catch {
        // storage may be unavailable
      }
    }, 500);
  }

  function persistChatMessages(tabId: string, messages: StudioChatMessage[]) {
    if (!tabId) return;
    try {
      localStorage.setItem(
        `cie:studio-chat:${analysis.id}:${tabId}`,
        JSON.stringify(serializeChatMessages(messages)),
      );
    } catch {
      // storage may be unavailable
    }
    scheduleServerChatSave();
  }

  function exportChats() {
    persistChatMessages(activeChatId, chatMessages);
    const tabs = chatTabs.length
      ? chatTabs
      : activeChatId
        ? [{ id: activeChatId, title: t("Chat"), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }]
        : [];
    if (tabs.length === 0) {
      setError(t("No conversations to export."));
      return;
    }
    const sections: string[] = [
      `# ${analysis.projectName} — ${t("Conversations")}`,
      "",
      `${t("Exported")}: ${new Date().toLocaleString()}`,
      "",
    ];
    for (const tab of tabs) {
      let messages: Array<{ role?: string; content?: string }> = [];
      if (tab.id === activeChatId) {
        messages = serializeChatMessages(chatMessages);
      } else {
        try {
          const raw = localStorage.getItem(`cie:studio-chat:${analysis.id}:${tab.id}`);
          messages = raw ? (JSON.parse(raw) as Array<{ role?: string; content?: string }>) : [];
        } catch {
          messages = [];
        }
      }
      sections.push(`## ${tab.title}`, "");
      if (messages.length === 0) sections.push(t("No messages."), "");
      for (const message of messages) {
        const role = message.role === "user" ? t("You") : t("Assistant");
        sections.push(`### ${role}`, "", String(message.content ?? ""), "");
      }
    }
    const blob = new Blob([sections.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `ai-budy-chats-${new Date().toISOString().slice(0, 10)}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function createChatTab() {
    if (chatBusy) return;
    const at = new Date().toISOString();
    const tab: StudioChatTab = {
      id: `chat-${Date.now()}`,
      title: t("New chat"),
      createdAt: at,
      updatedAt: at,
    };
    persistChatMessages(activeChatId, chatMessages);
    skipChatSaveRef.current = true;
    setChatTabs((current) => [...current, tab]);
    setActiveChatId(tab.id);
    setChatMessages([]);
    setChatInput("");
    setChatError(null);
    setChatRetryQuestion(null);
    setChatSwitchNotice(null);
    chatHydratedRef.current = true;
  }

  function switchChatTab(tabId: string) {
    if (chatBusy || tabId === activeChatId) return;
    const tab = chatTabs.find((item) => item.id === tabId);
    if (!tab) return;
    persistChatMessages(activeChatId, chatMessages);
    skipChatSaveRef.current = true;
    setActiveChatId(tabId);
    let messages: StudioChatMessage[] = [];
    try {
      const raw = localStorage.getItem(`cie:studio-chat:${analysis.id}:${tabId}`);
      const parsed = JSON.parse(raw ?? "[]") as StudioChatMessage[];
      messages = Array.isArray(parsed) ? parsed.slice(-40) : [];
    } catch {
      messages = [];
    }
    setChatMessages(messages);
    setChatInput("");
    setChatError(null);
    setChatRetryQuestion(null);
    setChatSwitchNotice(null);
    setTaskQueue(null);
    chatHydratedRef.current = true;
  }

  function closeChatTab(tabId: string) {
    if (chatBusy) return;
    const remaining = chatTabs.filter((tab) => tab.id !== tabId);
    try {
      localStorage.removeItem(`cie:studio-chat:${analysis.id}:${tabId}`);
    } catch {
      // ignore storage failures
    }
    if (remaining.length === 0) {
      const at = new Date().toISOString();
      const tab: StudioChatTab = {
        id: `chat-${Date.now()}`,
        title: t("New chat"),
        createdAt: at,
        updatedAt: at,
      };
      setChatTabs([tab]);
      setActiveChatId(tab.id);
      setChatMessages([]);
      return;
    }
    setChatTabs(remaining);
    if (tabId === activeChatId) {
      const index = chatTabs.findIndex((tab) => tab.id === tabId);
      const next = remaining[Math.min(Math.max(0, index - 1), remaining.length - 1)];
      setActiveChatId(next.id);
      let messages: StudioChatMessage[] = [];
      try {
        const raw = localStorage.getItem(`cie:studio-chat:${analysis.id}:${next.id}`);
        const parsed = JSON.parse(raw ?? "[]") as StudioChatMessage[];
        messages = Array.isArray(parsed) ? parsed.slice(-40) : [];
      } catch {
        messages = [];
      }
      setChatMessages(messages);
    }
  }

  function clearActiveChat() {
    persistChatMessages(activeChatId, []);
    setChatMessages([]);
    setChatTabs((current) =>
      current.map((tab) => (tab.id === activeChatId ? { ...tab, title: t("New chat") } : tab)),
    );
  }

  async function refreshCheckpoints(): Promise<void> {
    setCheckpointsBusy(true);
    setCheckpointError(null);
    try {
      const result = await api.checkpoints(analysis.id);
      setCheckpoints(result.checkpoints);
    } catch (requestError) {
      setCheckpointError(
        requestError instanceof Error ? requestError.message : t("Could not load checkpoints."),
      );
    } finally {
      setCheckpointsBusy(false);
    }
  }

  async function restoreAgentCheckpoint(checkpoint: ProjectCheckpoint): Promise<void> {
    if (
      !window.confirm(
        t("Restore every file changed by this run to its pre-run state? New files will be removed."),
      )
    ) {
      return;
    }
    setCheckpointRestoreBusy(checkpoint.id);
    setCheckpointMessage(null);
    try {
      const result = await api.restoreCheckpoint(analysis.id, checkpoint.id);
      const paths = checkpoint.files.map((file) => file.path);
      setCheckpointMessage(
        result.failed.length > 0
          ? t("Restored {restored}, removed {deleted}; {failed} file(s) failed.", {
              restored: result.restored,
              deleted: result.deleted,
              failed: result.failed.length,
            })
          : t("Restored {restored} and removed {deleted} file(s).", {
              restored: result.restored,
              deleted: result.deleted,
            }),
      );
      await refreshCheckpoints();
      await refreshAgentFiles(paths);
      await refreshChangeReport(false);
      onRescan?.();
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : t("Could not restore the checkpoint."),
      );
    } finally {
      setCheckpointRestoreBusy(null);
    }
  }

  useEffect(() => {
    if (rightTab === "checkpoints") void refreshCheckpoints();
  }, [rightTab, analysis.id]);

  function updateMentionQuery(value: string, cursor: number): void {
    const before = value.slice(0, Math.max(0, cursor));
    const match = before.match(/(?:^|[\s(])@([\w./-]*)$/);
    setMentionQuery(match ? match[1] : null);
  }

  function insertMention(filePath: string): void {
    const textarea = chatTextareaRef.current;
    const cursor = textarea?.selectionStart ?? chatInput.length;
    const before = chatInput.slice(0, cursor);
    const match = before.match(/(?:^|[\s(])@([\w./-]*)$/);
    if (!match) {
      setMentionQuery(null);
      return;
    }
    const tokenStart = cursor - match[1].length - 1;
    const next = `${chatInput.slice(0, tokenStart)}@${filePath} ${chatInput.slice(cursor)}`;
    setChatInput(next);
    setMentionQuery(null);
    window.requestAnimationFrame(() => {
      textarea?.focus();
      const position = tokenStart + filePath.length + 2;
      textarea?.setSelectionRange(position, position);
    });
  }

  function continueRemainingWork(): void {
    if (!taskQueue || chatBusy) return;
    if (taskQueue.status === "running") return;
    const budgetStopped = taskQueue.tasks.some((task) =>
      /hard cost cap|not enough lifetime budget|retry refused/i.test(task.notes ?? ""),
    );
    if (
      !window.confirm(
        budgetStopped
          ? t(
              "The token safety limit was reached. Continue with a fresh task budget? Completed files are preserved and extra tokens will be used.",
            )
          : t(
              "Resume the remaining work? Completed files are preserved, but this will spend more tokens.",
            ),
      )
    ) {
      return;
    }
    void askProject(taskQueue.goal, false, {
      retryFailed: true,
      resetBudgets: budgetStopped,
      skipClarify: true,
      workspaceMode: "build",
    });
  }

  function setLastUserStatus(status: StudioChatMessage["status"]) {
    setChatMessages((current) => {
      for (let index = current.length - 1; index >= 0; index -= 1) {
        if (current[index].role === "user" && !current[index].note) {
          return current.map((message, messageIndex) =>
            messageIndex === index ? { ...message, status } : message,
          );
        }
      }
      return current;
    });
  }

  async function askProject(
    question = chatInput,
    appendUser = true,
    runOptions: {
      retryFailed?: boolean;
      resetBudgets?: boolean;
      confirmed?: boolean;
      skipClarify?: boolean;
      intent?: IntentAnalysis;
      workspaceMode?: AiWorkspaceMode;
      provider?: AiProviderId;
      model?: string;
    } = {},
  ) {
    const modeForRun = runOptions.workspaceMode ?? studioMode;
    if (!active || (!question.trim() && !attachment) || chatBusy) return;
    setMentionQuery(null);
    setConfirmation(null);
    const localProvider = !online
      ? aiSettings?.providers.find(
          (provider) => provider.id === "local" && (provider.models.length > 0 || provider.model),
        )
      : undefined;
    const offlineModel = localProvider
      ? { provider: "local" as AiProviderId, model: localProvider.model || localProvider.models[0] }
      : null;
    const runProvider = offlineModel?.provider ?? runOptions.provider ?? active.provider;
    const runModel = offlineModel?.model ?? runOptions.model ?? active.model;
    const baseText = question.trim();
    const text = attachment
      ? `${baseText}${baseText ? "\n\n" : ""}Ek dosya: ${attachment.path}`
      : baseText;
    const userMessage = { role: "user" as const, content: text, status: "running" as const };
    const sentAttachment = attachment;
    let history = compactConversationHistory(
      chatMessages
        .filter((message) => !message.note)
        .map((message) => ({ role: message.role, content: message.content })),
      8,
    );
    if (appendUser) {
      setChatMessages((current) => [...current, userMessage]);
      setChatInput("");
      setAttachment(null);
    } else {
      const last = chatMessages[chatMessages.length - 1];
      if (last?.role === "user" && last.content === text) {
        history = compactConversationHistory(
          chatMessages
            .slice(0, -1)
            .filter((message) => !message.note)
            .map((message) => ({ role: message.role, content: message.content })),
          8,
        );
      }
    }
    setClarification(null);
    setModelNotice(null);
    lastIntentRef.current = null;
    setIntentOpenIndex(null);
    setChatBusy(true);
    if (!appendUser) setLastUserStatus("running");
    setChatError(null);
    setChatRetryQuestion(null);
    agentStopRequestedRef.current = false;
    setChatLiveSteps([]);
    setChatLiveLogs([]);
    setChatLivePlan(null);
    setChatLiveAnswer("");
    chatLiveLogsRef.current = [];
    if (liveBrowser) setLiveArmed(true);
    setError(null);
    setPermissionQueue([]);
    setPermissionBusy(false);
    const controller = new AbortController();
    agentAbortRef.current = controller;
    const liveSteps: AiAgentStep[] = [];
    let runStarted = false;
    let failedBeforeStart = false;
    let deliveryFailed = false;
    let sawStep = false;
    let sawModelOutput = false;
    const restoreUnsentMessage = () => {
      if (appendUser) {
        setChatMessages((current) => {
          const last = current[current.length - 1];
          return last?.role === "user" && last.content === text ? current.slice(0, -1) : current;
        });
        setChatInput((current) => (current.trim() ? current : baseText));
        if (sentAttachment) setAttachment((current) => current ?? sentAttachment);
      }
      setChatRetryQuestion(null);
    };
    const holder: { result: AiAgentResult | null } = { result: null };
    const useTaskLoop = true;
    setTaskQueue(null);
    setAgentChangeReport(null);
    setSelectedChangePath("");

    const handleEvent = (event: AiAgentEvent) => {
      if (event.type === "intent" || event.type === "plan" || event.type === "start") {
        runStarted = true;
      }
      if (event.type === "step") {
        runStarted = true;
        sawStep = true;
        liveSteps.push(event.step);
        setChatLiveSteps([...liveSteps]);
        appendAgentTerminal(event.step);
      } else if (event.type === "log") {
        chatLiveLogsRef.current = [...chatLiveLogsRef.current, event.entry].slice(-200);
        setChatLiveLogs(chatLiveLogsRef.current);
        if (event.entry.label === "Live browser opened") {
          setLiveArmed(true);
          setLiveFrameReady(false);
          setLiveFrameKey((value) => value + 1);
        }
      } else if (event.type === "permission") {
        setPermissionQueue((queue) => [...queue, event.request]);
        setPermissionBusy(false);
      } else if (event.type === "intent") {
        lastIntentRef.current = event.intent;
      } else if (event.type === "confirm") {
        runStarted = true;
        setClarification(null);
        setConfirmation({ intent: event.intent, original: text });
        setLastUserStatus("waiting");
      } else if (event.type === "clarify") {
        runStarted = true;
        setConfirmation(null);
        setClarification({ request: event.request, original: text });
        setLastUserStatus("waiting");
      } else if (event.type === "model") {
        setModelNotice({ from: event.from, to: event.to, reason: event.reason });
      } else if (event.type === "task") {
        runStarted = true;
        setTaskQueue(event.queue);
      } else if (event.type === "token") {
        runStarted = true;
        sawModelOutput = true;
        setChatLiveAnswer((current) => current + event.text);
      } else if (event.type === "done") {
        holder.result = event.result;
        if (event.result.taskQueue) setTaskQueue(event.result.taskQueue);
      } else if (event.type === "error") {
        if (!runStarted) failedBeforeStart = true;
        if (isProviderDeliveryFailure(event.message)) {
          deliveryFailed = true;
        }
        setChatError(event.message);
      }
    };

    try {
      if (useTaskLoop) {
        await api.tasks.loopStream(
          analysis.id,
          text,
          {
            activeFile: activeFile ?? undefined,
            provider: runProvider,
            model: runModel,
            allowWrite: modeForRun === "build" ? agentAllowWrite : false,
            allowCommands: modeForRun === "build" ? agentAllowCommands : false,
            language: locale,
            ...(modeForRun === "build" ? {} : { maxTasks: 1, maxMinutes: 15 }),
            parallelTasks: modeForRun === "build" ? prefs.parallelTasks : 1,
            workspaceMode: modeForRun,
            specVerify: modeForRun === "build" && agentAllowWrite,
            retryFailed: runOptions.retryFailed === true,
            resetBudgets: runOptions.resetBudgets === true,
            agentProfile,
            clarified: runOptions.skipClarify === true,
            confirmed: runOptions.confirmed === true,
            intent: runOptions.intent,
            history: history.slice(-8),
            liveBrowser,
          },
          handleEvent,
          controller.signal,
        );
      } else {
        await api.ai.agentStream(
          analysis.id,
          text,
          {
            mode: "auto",
            history,
            activeFile: activeFile ?? undefined,
            provider: runProvider,
            model: runModel,
            allowWrite: modeForRun === "build" ? agentAllowWrite : false,
            allowCommands: modeForRun === "build" ? agentAllowCommands : false,
            language: locale,
            workspaceMode: modeForRun,
            clarified: runOptions.skipClarify === true,
            liveBrowser,
          },
          handleEvent,
          controller.signal,
        );
      }
    } catch (requestError) {
      if (controller.signal.aborted && agentStopRequestedRef.current) {
        setLastUserStatus("stopped");
        holder.result = {
          instruction: text,
          summary: t("Stopped by the user."),
          steps: liveSteps,
          changedFiles: [],
          ranCommands: [],
          stoppedReason: "aborted",
          provider: runProvider,
          model: runModel,
          createdAt: new Date().toISOString(),
        };
      } else if (controller.signal.aborted) {
        // The browser connection dropped (screen lock, sleep, reload). The run
        // keeps going on the server, so resume silently instead of showing an
        // error screen.
        const queue = await api.tasks.get(analysis.id).catch(() => null);
        if (queue?.queue) setTaskQueue(queue.queue);
        resumeTaskQueueSilently();
      } else {
        const message =
          requestError instanceof Error ? requestError.message : t("Project chat failed");
        if (/failed to fetch|load failed|network|econnreset|terminated|connection/i.test(message)) {
          resumeTaskQueueSilently();
        } else {
          setLastUserStatus("failed");
          setChatError(message);
          if (!runStarted || (isProviderDeliveryFailure(message) && !sawStep && !sawModelOutput)) {
            deliveryFailed = true;
            restoreUnsentMessage();
          } else {
            setChatRetryQuestion(text);
          }
        }
      }
    } finally {
      agentAbortRef.current = null;
    }

    if (
      !sawStep &&
      !sawModelOutput &&
      (failedBeforeStart || deliveryFailed)
    ) {
      restoreUnsentMessage();
    }

    if (holder.result) {
      const result = holder.result;
      const failedTasks =
        result.taskQueue?.tasks.some(
          (task) => task.status === "failed" || task.status === "blocked",
        ) ?? false;
      const stoppedByUser =
        result.stoppedReason === "aborted" ||
        /^stopped by the user\.?$/i.test(result.summary.trim());
      setLastUserStatus(
        stoppedByUser ? "stopped" : failedTasks ? "failed" : "done",
      );
      if (!stoppedByUser) setChatMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: result.summary,
          evidence:
            result.usage?.contextFiles?.map((item) => ({ path: item.path, startLine: item.startLine })) ?? [],
          steps: result.steps,
          logs: result.logs?.slice(-150),
          tokenUsage: result.tokenUsage,
          costUsd: result.costUsd,
          plan: result.plan,
          planPath: result.planPath,
          mode: modeForRun,
          provider: result.provider,
          model: result.model,
          taskQueue: result.taskQueue,
          stages: result.stages,
          intent: lastIntentRef.current ?? undefined,
          changeReport: result.changeReport,
          readMap: result.readMap,
          extraction: result.extraction,
          changedFiles: result.changedFiles,
        },
      ]);
      // A final verification retry can change no files while earlier attempts
      // already wrote them. Use the task queue's cumulative changed files so the
      // preview still refreshes and opens when the build finishes.
      const resultChangedFiles =
        result.changedFiles.length > 0
          ? result.changedFiles
          : [
              ...new Set(
                (result.taskQueue?.tasks ?? []).flatMap((task) => task.changedFiles ?? []),
              ),
            ];
      if (!stoppedByUser && resultChangedFiles.length > 0) {
        const visual = isVisualChange(resultChangedFiles);
        const destination = visual ? "preview" : "progress";
        await refreshAgentFiles(resultChangedFiles);
        if (result.changeReport) {
          setAgentChangeReport(result.changeReport);
          setSelectedChangePath(result.changeReport.files[0]?.path ?? "");
        }
        setRightTab(destination);
        if (visual) setPreviewKey((value) => value + 1);
        keepRightTabRef.current = true;
        // Progress and changed files live in the Progress tab, not the chat.
      }
      const queue = result.taskQueue;
      const pendingTasks =
        queue?.tasks.filter(
          (task) => task.status === "pending" || task.status === "in_progress",
        ) ?? [];
      const blockedTasks =
        queue?.tasks.filter(
          (task) => task.status === "failed" || task.status === "blocked",
        ) ?? [];
      const budgetStop =
        /hard cost cap|not enough lifetime budget|retry refused/i.test(result.summary) ||
        (queue?.tasks ?? []).some((task) =>
          /hard cost cap|not enough lifetime budget|retry refused/i.test(task.notes ?? ""),
        );
      if (
        !stoppedByUser &&
        prefs.autoContinue &&
        pendingTasks.length > 0 &&
        blockedTasks.length === 0
      ) {
        const done = queue!.tasks.filter((task) => task.status === "done").length;
        const key = `${done}:${pendingTasks.map((task) => task.id).join(",")}`;
        if (
          key !== autoContinueRef.current.key &&
          autoContinueRef.current.count < 3
        ) {
          autoContinueRef.current = {
            count: autoContinueRef.current.count + 1,
            key,
          };
          const goal = queue!.goal;
          window.setTimeout(() => {
            void askProject(goal, false, {
              retryFailed: true,
              resetBudgets: budgetStop,
              skipClarify: true,
              workspaceMode: "build",
            });
          }, 1_200);
        }
      }
    }
    setChatLiveSteps([]);
    setChatLiveLogs([]);
    setChatLivePlan(null);
    setChatLiveAnswer("");
    chatLiveLogsRef.current = [];
    setChatBusy(false);
  }
  async function uploadAsset(file: File) {
    if (assetBusy) return;
    if (file.size > 15_000_000) {
      setError(t("Asset is too large (maximum 15 MB)."));
      return;
    }
    setAssetBusy(true);
    setError(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ""));
        reader.onerror = () => reject(reader.error ?? new Error("Could not read the file."));
        reader.readAsDataURL(file);
      });
      const dataBase64 = dataUrl.split(",")[1] ?? "";
      const safeName = file.name.replace(/[^\w.\-]+/g, "-") || "asset.bin";
      const uploaded = await api.uploadAsset(analysis.id, `assets/${safeName}`, dataBase64);
      setMessage(
        t("Uploaded {path} ({size} KB). Ask the agent to read, search or summarize it.", {
          path: uploaded.filePath,
          size: Math.max(1, Math.round(uploaded.bytes / 1024)),
        }),
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : t("Could not upload the asset."),
      );
    } finally {
      setAssetBusy(false);
      if (assetInputRef.current) assetInputRef.current.value = "";
    }
  }

  async function attachTaskFile(file: File) {
    if (assetBusy) return;
    if (file.size > 15_000_000) {
      setError(t("File is too large (maximum 15 MB)."));
      return;
    }
    setAssetBusy(true);
    setError(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ""));
        reader.onerror = () => reject(reader.error ?? new Error("Could not read the file."));
        reader.readAsDataURL(file);
      });
      const dataBase64 = dataUrl.split(",")[1] ?? "";
      const safeName = file.name.replace(/[^\w.\-]+/g, "-") || "attachment.bin";
      const uploaded = await api.uploadAsset(analysis.id, `assets/${safeName}`, dataBase64);
      setAttachment({ path: uploaded.filePath, name: file.name, bytes: uploaded.bytes });
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : t("Could not attach the file."),
      );
    } finally {
      setAssetBusy(false);
      if (taskFileInputRef.current) taskFileInputRef.current.value = "";
    }
  }

  async function createNewFile() {
    const path = newFileDraft.trim().replace(/^\/+/, "");
    if (!path || newFileBusy) return;
    setNewFileBusy(true);
    setError(null);
    try {
      const template = FILE_TEMPLATES.find((item) => item.id === newFileTemplate);
      const content = template?.content ?? "";
      const created = await api.createFile(analysis.id, path);
      if (content) {
        await api.writeFile(analysis.id, created.filePath, content);
      }
      pendingOpenFileRef.current = created.filePath;
      setContents((current) => ({ ...current, [created.filePath]: content }));
      setSavedContents((current) => ({ ...current, [created.filePath]: content }));
      setOpenTabs((current) => [...new Set([...current, created.filePath])]);
      setActiveFile(created.filePath);
      setNewFileOpen(false);
      setNewFileDraft("");
      setNewFileTemplate("empty");
      setMessage(t("Created {path}", { path: created.filePath }));
      onRescan();
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : t("Could not create the file."),
      );
    } finally {
      setNewFileBusy(false);
    }
  }

  async function createTestFile() {
    if (!testGenResult || saving) return;
    setSaving(true);
    setError(null);
    try {
      await api.writeFile(analysis.id, testGenResult.testFilePath, testGenResult.content);
      setContents((current) => ({ ...current, [testGenResult.testFilePath]: testGenResult.content }));
      setSavedContents((current) => ({ ...current, [testGenResult.testFilePath]: testGenResult.content }));
      setOpenTabs((current) =>
        current.includes(testGenResult.testFilePath)
          ? current
          : [...current, testGenResult.testFilePath],
      );
      setActiveFile(testGenResult.testFilePath);
      setAnalysisStale(true);
      setMessage(t("Test file created. Rescan to include it in the graph and test discovery."));
      setTestGenResult(null);
      setTestGenInstruction("");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("Could not create the test file"));
    } finally {
      setSaving(false);
    }
  }

  const testGenDiff = useMemo(
    () => (testGenResult ? diffLines("", testGenResult.content) : []),
    [testGenResult],
  );

  function startResize(side: "left" | "right", event: ReactPointerEvent<HTMLDivElement>) {
    event.preventDefault();
    const container = studioRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const startX = event.clientX;
    const startLeft = leftWidth;
    const startRight = rightWidth;
    const minLeft = 180;
    const minCenter = 320;
    const minRight = 220;
    const handle = event.currentTarget;
    const pointerId = event.pointerId;
    const previousUserSelect = document.body.style.userSelect;
    const previousCursor = document.body.style.cursor;
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";
    setResizing(side);
    try {
      handle.setPointerCapture(pointerId);
    } catch {
      // pointer capture is best-effort
    }

    const onMove = (moveEvent: PointerEvent) => {
      if (side === "left") {
        const maxLeft = Math.min(rect.width * 0.45, rect.width - startRight - minCenter);
        setLeftWidth(Math.max(minLeft, Math.min(maxLeft, startLeft + moveEvent.clientX - startX)));
      } else {
        const maxRight = Math.min(rect.width * 0.8, rect.width - startLeft - minCenter);
        setRightWidth(Math.max(minRight, Math.min(maxRight, startRight - (moveEvent.clientX - startX))));
      }
    };
    const onUp = () => {
      document.body.style.userSelect = previousUserSelect;
      document.body.style.cursor = previousCursor;
      setResizing(null);
      try {
        handle.releasePointerCapture(pointerId);
      } catch {
        // already released
      }
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", onUp);
      handle.removeEventListener("pointercancel", onUp);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("blur", onUp);
      setLeftWidth((value) => {
        localStorage.setItem("cie:studio-left-width", String(value));
        return value;
      });
      setRightWidth((value) => {
        localStorage.setItem("cie:studio-right-width", String(value));
        return value;
      });
    };
    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", onUp);
    handle.addEventListener("pointercancel", onUp);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("blur", onUp);
  }

  function renderModelPicker() {
    return (
           active ? (
              <div className="studio-model-wrap">
                <button
                  className="studio-model-trigger compact"
                  onClick={() => {
                    if (modelPickerOpen) setPendingContinue(null);
                    openModelPicker();
                  }}
                  title={`${providerDisplayName(active.provider)} · ${active.model}`}
                >
                  <span className="studio-model-trigger-model">{active.model || t("Select a model")}</span>
                  <span className="studio-model-trigger-provider">
                    {aiSettings?.autoSwitchModels === false
                      ? t("Manual")
                      : modelChain.length > 0
                        ? `${t("Custom")} · ${modelChain.length}`
                        : t("Auto")}
                  </span>
                  <ChevronDown size={11} />
                </button>
                {modelPickerOpen ? (
                  <>
                    <div
                      className="studio-model-backdrop"
                      onClick={() => {
                        setModelPickerOpen(false);
                        setPendingContinue(null);
                      }}
                    />
                    <div className="studio-model-popover" onClick={(event) => event.stopPropagation()}>
                      <div className="studio-model-popover-head">
                        <div className="studio-model-popover-title">
                          <span>{t("Code model")}</span>
                          <strong>{t("Choose a provider and model")}</strong>
                        </div>
                        <button
                          onClick={() => {
                            setModelPickerOpen(false);
                            openSettings("models", true);
                          }}
                        >
                          {t("Add provider")}
                        </button>
                      </div>
                      <div className="studio-model-provider-tabs">
                        {configuredProviders.map((provider) => (
                          <button
                            key={provider.id}
                            className={provider.id === pickerProvider ? "is-active" : ""}
                            onClick={() => {
                              setModelCatalogProvider(provider.id);
                              setModelDraft(provider.model);
                              setModelCatalog([]);
                              void loadModels(provider.id);
                            }}
                          >
                            <span>{provider.name}</span>
                          </button>
                        ))}
                      </div>
                      <div className={`studio-model-picked-row ${modelChain.length === 0 ? "is-auto" : ""}`}>
                        <span className="studio-model-picked-label">{t("Selected")}</span>
                        {modelChain.length === 0 ? (
                          <span className="studio-model-picked-auto">
                            {t("Auto selection")}
                          </span>
                        ) : (
                          modelChain.map((item, index) => (
                            <span
                              key={`${item.provider}::${item.model}`}
                              className="studio-model-picked-chip"
                              title={`${item.provider}/${item.model}`}
                            >
                              <b>{index + 1}</b>
                              <span>
                                {item.provider}/{item.model}
                              </span>
                              <button
                                onClick={() => void removeModelFromChain(index)}
                                disabled={chainBusy}
                                aria-label={t("Remove")}
                              >
                                <X size={9} />
                              </button>
                            </span>
                          ))
                        )}
                        {modelChain.length > 0 ? (
                          <button
                            className="studio-model-picked-clear"
                            onClick={() => void saveModelChain([])}
                            disabled={chainBusy}
                          >
                            {t("Auto")}
                          </button>
                        ) : null}
                      </div>
                      <div className="studio-model-list-head">
                        <span className="studio-model-section-label">
                          {t("Available models")}
                          {modelCatalog.length > 0 ? ` · ${modelCatalog.length}` : ""}
                        </span>
                        <div>
                          <button
                            className="ghost-button"
                            onClick={() => {
                              const provider = modelCatalogProvider ?? active?.provider;
                              if (provider) void loadModels(provider, true);
                            }}
                            disabled={modelCatalogBusy}
                            title={t("Refresh model list")}
                          >
                            {modelCatalogBusy ? <Loader2 size={11} className="spin" /> : <RefreshCw size={11} />}
                          </button>
                        </div>
                      </div>
                      {modelCatalog.length > 0 ? (
                        <div className="studio-model-rows">
                          {modelCatalog.slice(0, 120).map((model) => {
                            const provider = pickerProvider;
                            const selected = isModelSelected(provider, model);
                            const isActive =
                              active?.provider === provider && active?.model === model;
                            return (
                              <div
                                key={model}
                                className={`studio-model-row ${selected ? "is-selected" : ""} ${isActive ? "is-active" : ""}`}
                              >
                                <button
                                  className="studio-model-row-toggle"
                                  onClick={() => {
                                    if (provider) void toggleModelInChain(provider, model);
                                  }}
                                  title={selected ? t("Remove from selected models") : t("Add to selected models")}
                                >
                                  <span className="studio-model-row-check">
                                    {selected ? <Check size={10} /> : <Plus size={10} />}
                                  </span>
                                  <span className="studio-model-row-name">{model}</span>
                                </button>
                                <button
                                  className="studio-model-row-use"
                                  onClick={() => provider && selectCodeModel(provider, model)}
                                  disabled={isActive}
                                >
                                  {isActive ? <Check size={10} /> : null}
                                  {isActive ? t("Active") : t("Use")}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      ) : pickerProvider === "local" ? (
                        <div className="studio-model-empty">
                          {t("Start Ollama and pull a model; downloaded local models appear here automatically.")}
                        </div>
                      ) : (
                        <div className="studio-model-empty">
                          {t("Fetch the provider model list or type a model id.")}
                        </div>
                      )}
                      <details className="studio-model-advanced">
                        <summary>{t("Advanced: enter a model id")}</summary>
                        <div className="studio-model-input-row">
                          <input
                            value={modelDraft}
                            onChange={(event) => setModelDraft(event.target.value)}
                            placeholder={t("Model id")}
                            spellCheck={false}
                          />
                          <button
                            onClick={() => {
                              const provider = modelCatalogProvider ?? active?.provider;
                              if (provider && modelDraft.trim()) void toggleModelInChain(provider, modelDraft.trim());
                            }}
                            disabled={!modelDraft.trim()}
                          >
                            {t("Add to selected")}
                          </button>
                        </div>
                      </details>
                    </div>
                  </>
                ) : null}
              </div>
            ) : (
              <button className="action-button" onClick={() => openSettings("models")}>
                <Sparkles size={12} /> {t("Configure AI")}
              </button>
            )
    );
  }

  return (
    <div
      ref={studioRef}
      className={`code-studio ${chatExpanded ? "chat-expanded" : ""} ${
        previewFullscreen ? "preview-fullscreen" : ""
      } ${resizing ? "is-resizing" : ""}`}
      style={{ "--studio-left": `${leftWidth}px`, "--studio-right": `${rightWidth}px` } as CSSProperties}
    >
      <aside className="code-studio-sidebar">
        <div className="code-studio-side-head">
          {recent && onLoadRecent && onRemoveRecent ? (
            <ProjectSwitcher
              analysis={analysis}
              recent={recent}
              onLoadRecent={onLoadRecent}
              onRemoveRecent={onRemoveRecent}
            />
          ) : (
            <strong>{analysis.projectName}</strong>
          )}
        </div>
        {onOpenProject ? (
          <button className="studio-open-project" onClick={onOpenProject}>
            <FolderOpen size={12} /> {t("Open or create project")}
          </button>
        ) : null}
        <div className="studio-side-tabs">
          <button className={sidebarTab === "chat" ? "is-active" : ""} onClick={() => setSidebarTab("chat")}>
            <MessageSquare size={12} /> {t("Chats")}
          </button>
          <button className={sidebarTab === "files" ? "is-active" : ""} onClick={() => setSidebarTab("files")}>
            <Folder size={12} /> {t("Files")}
          </button>
        </div>

        {sidebarTab === "files" ? (
          <>
            <div className="studio-tree-toolbar">
              <button
                className="studio-tree-new"
                onClick={() => {
                  setNewFileDraft("");
                  setNewFileTemplate("empty");
                  setNewFileOpen(true);
                }}
                title={t("New file")}
                aria-label={t("New file")}
              >
                <Plus size={12} />
              </button>
              <button
                className="studio-tree-icon"
                onClick={() => assetInputRef.current?.click()}
                disabled={assetBusy}
                title={t("Add file (PDF, Word, Excel, JSON, text, image)")}
                aria-label={t("Add file (PDF, Word, Excel, JSON, text, image)")}
              >
                {assetBusy ? <Loader2 size={11} className="spin" /> : <Upload size={11} />}
              </button>
              <input
                ref={assetInputRef}
                type="file"
                hidden
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void uploadAsset(file);
                }}
              />
              <button
                className="studio-tree-icon"
                onClick={() => setLibraryOpen(true)}
                title={t("Asset library")}
                aria-label={t("Asset library")}
              >
                <Library size={11} />
              </button>
              <button
                className="studio-tree-icon"
                onClick={() =>
                  setExpanded(
                    expanded.size > 0
                      ? new Set()
                      : new Set(collectFolderPaths(tree, 50)),
                  )
                }
                title={expanded.size > 0 ? t("Collapse all") : t("Expand all")}
                aria-label={expanded.size > 0 ? t("Collapse all") : t("Expand all")}
              >
                {expanded.size > 0 ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              </button>
            </div>
            <div className="studio-file-tree">
              <StudioTree
                nodes={tree}
                depth={0}
                expanded={expanded}
                onToggle={(path) =>
                  setExpanded((current) => {
                    const next = new Set(current);
                    if (next.has(path)) next.delete(path);
                    else next.add(path);
                    return next;
                  })
                }
                onOpen={(path) => void openFile(path)}
                selected={activeFile}
              />
            </div>
            <div className="studio-side-foot">
              <span>{t("{count} files", { count: analysis.files.length })}</span>
              <span>{analysis.git?.branch ?? t("no Git")}</span>
            </div>
          </>
        ) : (
          <div className="studio-side-chat">
            <div className="studio-side-chat-head">
              <strong>{t("Conversations")}</strong>
              <button onClick={createChatTab} disabled={chatBusy} title={t("New chat")}>
                <Plus size={10} />
              </button>
            </div>
            {chatSwitchNotice ? (
              <div className="studio-side-chat-notice" role="status">
                <Info size={10} />
                <span>{chatSwitchNotice}</span>
                <button
                  onClick={() => setChatSwitchNotice(null)}
                  aria-label={t("Dismiss")}
                >
                  <X size={9} />
                </button>
              </div>
            ) : null}
            <div className="studio-side-chat-list">
              {chatTabs.map((tab) => (
                <div
                  key={tab.id}
                  className={`studio-side-chat-item ${tab.id === activeChatId ? "is-active" : ""}`}
                >
                  <button
                    onClick={() => {
                      if (chatBusy) {
                        setChatSwitchNotice(
                          t(
                            "The active run belongs to this chat. Stop it before opening another conversation.",
                          ),
                        );
                        return;
                      }
                      setChatSwitchNotice(null);
                      switchChatTab(tab.id);
                    }}
                    title={
                      chatBusy
                        ? t("Stop the running agent to switch conversations.")
                        : tab.title
                    }
                  >
                    <MessageSquare size={9} />
                    <span>
                      {tab.title}
                      <small>{new Date(tab.updatedAt).toLocaleString()}</small>
                    </span>
                  </button>
                  <button
                    onClick={() => closeChatTab(tab.id)}
                    disabled={chatBusy}
                    aria-label={t("Close chat")}
                  >
                    <X size={8} />
                  </button>
                </div>
              ))}
            </div>
            <button className="studio-side-chat-new" onClick={createChatTab} disabled={chatBusy}>
              <Plus size={11} /> {t("New chat")}
            </button>
          </div>
        )}
      </aside>

            <section className="studio-workflow">
        <div className="studio-workflow-head">
          <div className="studio-workflow-actions">
            <button onClick={() => openSettings("reports")} title={t("Open the task report")}>
              <ListChecks size={12} /> {t("Reports")}
            </button>
            <button onClick={exportChats} title={t("Download all conversations")}>
              <Download size={12} /> {t("Export chats")}
            </button>
            <button onClick={() => setReviewOpen(true)} title={t("Review pending changes")}>
              <ShieldCheck size={12} /> {t("Review")}
            </button>
          </div>
        </div>

        {error ? (
          <div className="studio-banner error">
            <AlertTriangle size={12} /> {error}
          </div>
        ) : null}
        {message ? (
          <div className="studio-banner success">
            <CheckCircle2 size={12} /> {message}
          </div>
        ) : null}

        {indexStatus?.building ? (
          <div className="studio-index-banner is-building">
            <Loader2 size={12} className="spin" />
            <span>
              {t("Indexing project…")} {indexStatus.processed}/{indexStatus.total}
            </span>
          </div>
        ) : indexStatus && (!indexStatus.ready || indexStatus.stale || indexStatus.error) ? (
          <div className="studio-index-banner">
            <Database size={12} />
            <span>
              {indexStatus.error
                ? t("Index build failed: {message}", { message: indexStatus.error })
                : indexStatus.ready
                  ? t("The project index is stale. Rebuild it so search sees the latest files.")
                  : t("The project index is not ready. Build it for faster search and better answers.")}
            </span>
            <button onClick={() => void buildIndex()}>{t("Build index")}</button>
          </div>
        ) : null}

        {environmentAlert ? (
          <div className="studio-index-banner environment-banner">
            <Wrench size={12} />
            <span>
              {t("Missing recommended tools: {count}", {
                count: environmentAlert.names.length,
              })}{" "}
              {environmentAlert.names.slice(0, 3).join(", ")}
              {environmentAlert.names.length > 3 ? "…" : ""}
            </span>
            <button
              onClick={() => {
                setEnvironmentAlert(null);
                openSettings("general");
              }}
            >
              {t("Check environment")}
            </button>
          </div>
        ) : null}

        <div className="studio-workflow-log" ref={workflowScrollRef}>
          {chatMessages.length === 0 && !chatBusy ? (
            <div className={`studio-workflow-empty ${chatTabs.length > 1 ? "is-compact" : ""}`}>
              <div className="studio-workflow-empty-icon">
                <img className="studio-workflow-empty-logo" src="/aibudy_icon.png" alt="" />
              </div>
              {chatTabs.length <= 1 ? (
                <>
                  <strong>{t("One input. The agent handles the rest.")}</strong>
                  <span>
                    {t(
                      "Ask a question, request an edit, run a command, or build a feature. The agent inspects the project, uses tools, and shows every step.",
                    )}
                  </span>
                  <div className="studio-workflow-quick">
                    <button
                      onClick={() => void askProject(t("Explain this project using the analyzed graph and key files."))}
                    >
                      <Sparkles size={11} /> {t("Explain this project")}
                    </button>
                    <button onClick={() => void summarizeFullProject()} disabled={!active || summaryBusy}>
                      {summaryBusy ? <Loader2 size={11} className="spin" /> : <FileCode2 size={11} />}
                      {t("Full project summary")}
                    </button>
                    <button
                      onClick={() => void askProject(t("Find the main entry points and explain the request flow."))}
                    >
                      {t("Main entry points")}
                    </button>
                    {htmlFiles.length > 0 ? (
                      <button
                        onClick={() =>
                          void askProject(
                            t(
                              "Inspect the real site: read the entry HTML for the real selectors, open the page with browser_check, check console/runtime errors and the key UI flow, run audit_content, then report what works and what needs fixing.",
                            ),
                          )
                        }
                      >
                        <Eye size={11} /> {t("Inspect site")}
                      </button>
                    ) : null}
                    <button
                      onClick={() =>
                        void askProject(
                          t(
                            "Diagnose why the requested behavior is not working. Inspect the real entry points and asset wiring, run browser_check or a saved test scenario, identify the root cause with file:line evidence, then apply the minimal fix and verify it.",
                          ),
                        )
                      }
                    >
                      <AlertTriangle size={11} /> {t("Diagnose")}
                    </button>
                  </div>
                </>
              ) : (
                <span>
                  {t(
                    "Ask a question, request an edit, run a command, or build a feature. The agent inspects the project, uses tools, and shows every step.",
                  )}
                </span>
              )}
            </div>
          ) : (
            chatMessages.map((workflowMessage, index) => {
              const hasError =
                workflowMessage.role === "assistant" &&
                (workflowMessage.logs?.some((entry) => entry.level === "error") ?? false);
              const modelUnavailable =
                workflowMessage.role === "assistant" &&
                /(?:error 410|end of life|no longer available|model .* unavailable)/i.test(
                  workflowMessage.content,
                );
              // The loop formats the final task report; the raw model summary can
              // collapse markdown headings into one line. Prefer the clean task
              // resultSummary for assistant build messages.
              const cleanResult =
                workflowMessage.role === "assistant" && workflowMessage.taskQueue?.tasks?.length
                  ? workflowMessage.taskQueue.tasks[workflowMessage.taskQueue.tasks.length - 1]
                      ?.resultSummary
                  : undefined;
              const displayContent =
                cleanResult && cleanResult.trim() ? cleanResult : workflowMessage.content;
              return (
              <div
                key={index}
                className={`studio-workflow-message ${workflowMessage.role}${
                  workflowMessage.note ? " is-note" : ""
                }${
                  workflowMessage.role === "assistant" &&
                  ((workflowMessage.changedFiles?.length ?? 0) > 0 || workflowMessage.taskQueue)
                    ? " is-result"
                    : ""
                }`}
              >
                <div className="studio-workflow-role">
                  {workflowMessage.role === "user" ? <User size={11} /> : <Bot size={11} />}
                  <span>
                    {workflowMessage.role === "user"
                      ? t("You")
                      : workflowMessage.provider === "work-state"
                        ? t("Intent + records")
                        : workflowMessage.model ?? t("Agent")}
                  </span>
                  {workflowMessage.intent ? (
                    <div className="studio-intent-wrap">
                      <button
                        className={`studio-intent-trigger ${intentOpenIndex === index ? "is-open" : ""}`}
                        onClick={() =>
                          setIntentOpenIndex(intentOpenIndex === index ? null : index)
                        }
                        title={t("Understood request")}
                        aria-label={t("Understood request")}
                      >
                        <Sparkles size={10} />
                      </button>
                      {intentOpenIndex === index ? (
                        <div className="studio-intent-popover is-inline">
                          <div className="studio-intent-popover-head">
                            <strong>{t("Understood request")}</strong>
                            <button onClick={() => setIntentOpenIndex(null)} aria-label={t("Close")}>
                              <X size={11} />
                            </button>
                          </div>
                          <p>{workflowMessage.intent.understanding}</p>
                          <small>
                            {t("Scope")}: {t(workflowMessage.intent.scope)} · {t("Mode")}:{" "}
                            {t(workflowMessage.intent.mode === "single" ? "Single task" : "Task loop")}
                            {workflowMessage.intent.areas.length > 0
                              ? ` · ${workflowMessage.intent.areas.slice(0, 4).join(", ")}`
                              : ""}
                          </small>
                          <small>
                            {t("Context")}: {workflowMessage.intent.context} · {t("Tools")}:{" "}
                            {["core", ...workflowMessage.intent.toolGroups].join(" + ")}
                          </small>
                          {workflowMessage.intent.approach ? (
                            <small>
                              {t("Approach")}: {workflowMessage.intent.approach}
                            </small>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                  {workflowMessage.mode && workflowMessage.provider !== "work-state" ? (
                    <span className={`studio-mode-badge is-${workflowMessage.mode}`}>
                      {workflowMessage.mode === "ask"
                        ? t("Ask")
                        : workflowMessage.mode === "plan"
                          ? t("Plan")
                          : workflowMessage.mode === "research"
                            ? t("Research")
                            : t("Build")}
                    </span>
                  ) : null}
                  {workflowMessage.planPath ? (
                    <button
                      className="studio-plan-badge"
                      onClick={() => void openFile(workflowMessage.planPath!)}
                      title={workflowMessage.planPath}
                    >
                      <ListChecks size={9} /> {t("Plan")}
                    </button>
                  ) : null}
                  {workflowMessage.role === "user" && workflowMessage.status ? (
                    <span className={`studio-user-status is-${workflowMessage.status}`}>
                      {workflowMessage.status === "running" ? (
                        <Loader2 size={9} className="spin" />
                      ) : workflowMessage.status === "waiting" ? (
                        <MessageSquare size={9} />
                      ) : workflowMessage.status === "stopped" ? (
                        <Square size={8} />
                      ) : workflowMessage.status === "failed" ? (
                        <AlertTriangle size={9} />
                      ) : (
                        <CheckCircle2 size={9} />
                      )}
                      {workflowMessage.status === "running"
                        ? t("Working…")
                        : workflowMessage.status === "waiting"
                          ? t("Needs answer")
                          : workflowMessage.status === "stopped"
                            ? t("Stopped")
                            : workflowMessage.status === "failed"
                              ? t("Failed")
                              : t("Done")}
                    </span>
                  ) : null}
                  {workflowMessage.role === "user" &&
                  (workflowMessage.status === "stopped" || workflowMessage.status === "failed") ? (
                    <button
                      className="studio-chat-retry"
                      onClick={() =>
                        void askProject(workflowMessage.content, false, { skipClarify: true })
                      }
                      disabled={chatBusy}
                    >
                      <RefreshCw size={9} /> {t("Retry")}
                    </button>
                  ) : null}
                  {workflowMessage.tokenUsage ? (
                    <span className="studio-token-badge">
                      {formatTokens(workflowMessage.tokenUsage.totalTokens)} {t("tokens")}
                      {workflowMessage.costUsd ? ` · ${formatUsd(workflowMessage.costUsd)}` : ""}
                    </span>
                  ) : null}
                  {workflowMessage.steps && workflowMessage.steps.length > 0 ? (
                    <small>
                      {workflowMessage.steps.length} {t("steps")}
                    </small>
                  ) : null}
                  {hasError ? (
                    <button
                      className="studio-chat-retry"
                      onClick={() => setModelPickerOpen(true)}
                    >
                      {t("Switch model")}
                    </button>
                  ) : null}
                </div>
                <div className="studio-workflow-text">
                  {workflowMessage.role === "assistant" ? (
                    <CollapsibleAnswer
                      value={displayContent}
                      files={projectFilePaths}
                      onOpenFile={(path, line) => void openFileAt(path, line)}
                    />
                  ) : (
                    <FileRefText
                      value={workflowMessage.content}
                      files={projectFilePaths}
                      onOpenFile={(path, line) => void openFileAt(path, line)}
                    />
                  )}
                </div>
                {workflowMessage.role === "assistant" && workflowMessage.extraction ? (
                  <ExtractionTableView
                    table={workflowMessage.extraction}
                    onOpenFile={(path, line) => void openFileAt(path, line)}
                  />
                ) : null}
                {workflowMessage.role === "assistant" &&
                ((workflowMessage.steps && workflowMessage.steps.length > 0) ||
                  (workflowMessage.evidence && workflowMessage.evidence.length > 0) ||
                  (workflowMessage.changedFiles && workflowMessage.changedFiles.length > 0)) ? (
                  <details className="studio-workflow-details" open={hasError ? true : undefined}>
                    <summary title={t("Details")} aria-label={t("Details")}>
                      <Info size={11} />
                      <span className="studio-details-label">{t("Details")}</span>
                      <ChevronDown size={10} className="studio-details-chevron" />
                    </summary>
                    <PipelineTrace message={workflowMessage} />
                    {workflowMessage.logs && workflowMessage.logs.length > 0 ? (
                      <details className="studio-workflow-trace">
                        <summary>
                          {t("Trace log")} · {workflowMessage.logs.length}
                        </summary>
                        <div className="studio-trace-log">
                          {workflowMessage.logs.map((entry) => (
                            <div key={entry.id} className={`is-${entry.level}`}>
                              <span>
                                {entry.step ? `#${entry.step} · ` : ""}
                                {new Date(entry.at).toLocaleTimeString()}
                              </span>
                              <strong>{t(entry.label)}</strong>
                              {entry.detail ? <small>{entry.detail}</small> : null}
                            </div>
                          ))}
                        </div>
                      </details>
                    ) : null}
                    {workflowMessage.steps && workflowMessage.steps.length > 0 ? (
                      <div className="studio-workflow-steps">
                        {workflowMessage.steps.map((step) => (
                          <details key={step.index} className={step.ok ? "is-ok" : "is-fail"}>
                            <summary>
                              <span className="studio-agent-step-index">{step.index}</span>
                              <span className="studio-agent-step-action">{step.action}</span>
                              <small>{agentStepTarget(step)}</small>
                              <span className="studio-agent-step-meta">
                                {step.durationMs} ms
                                {step.tokenUsage ? ` · ${formatTokens(step.tokenUsage.totalTokens)} tok` : ""}
                              </span>
                              {step.ok ? <CheckCircle2 size={10} /> : <AlertTriangle size={10} />}
                            </summary>
                            <pre>{step.observation}</pre>
                          </details>
                        ))}
                      </div>
                    ) : null}
                    {workflowMessage.readMap && workflowMessage.readMap.length > 0 ? (
                      <div className="studio-read-map">
                        <div className="studio-read-map-head">
                          <FileCode2 size={10} /> {t("Read map")}
                          <span>{workflowMessage.readMap.length}</span>
                        </div>
                        {workflowMessage.readMap.slice(0, 12).map((entry) => (
                          <button
                            key={entry.path}
                            onClick={() => void openFile(entry.path)}
                            title={entry.path}
                          >
                            <span>{entry.path}</span>
                            <small>
                              {entry.tools.join(" · ")}
                              {entry.ranges.length > 0
                                ? ` · ${entry.ranges
                                    .slice(0, 2)
                                    .map((range) =>
                                      range.wholeFile
                                        ? "all"
                                        : `${range.start}-${range.end}`,
                                    )
                                    .join(", ")}`
                                : ""}
                              {entry.symbols.length > 0 ? ` · ${entry.symbols.slice(0, 3).join(", ")}` : ""}
                            </small>
                          </button>
                        ))}
                      </div>
                    ) : null}
                    {workflowMessage.evidence && workflowMessage.evidence.length > 0 ? (
                      <div className="studio-workflow-evidence">
                        {workflowMessage.evidence.slice(0, 8).map((item, evidenceIndex) => (
                          <button
                            key={`${item.path}-${item.startLine ?? 0}-${evidenceIndex}`}
                            onClick={() => void openFile(item.path)}
                            title={item.path}
                          >
                            <FileCode2 size={9} />
                            {item.path}
                            {item.startLine ? `:${item.startLine}` : ""}
                          </button>
                        ))}
                      </div>
                    ) : null}
                    {workflowMessage.changedFiles && workflowMessage.changedFiles.length > 0 ? (
                      <div className="studio-workflow-changed">
                        <div className="studio-workflow-changed-head">
                          <FileCode2 size={10} />
                          {t("Changed files")}
                          <span>{workflowMessage.changedFiles.length}</span>
                        </div>
                        <div className="studio-workflow-changed-list">
                          {workflowMessage.changedFiles.slice(0, 12).map((filePath) => (
                            <button
                              key={filePath}
                              onClick={() => void openFile(filePath)}
                              title={filePath}
                            >
                              {filePath}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </details>
                ) : null}
              </div>
              );
            })
          )}

          {chatBusy ? (
            <div className="studio-workflow-live">
              {chatLiveAnswer ? (
                <div className="studio-live-answer">
                  <MarkdownText
                    value={chatLiveAnswer}
                    files={projectFilePaths}
                    onOpenFile={(path, line) => void openFileAt(path, line)}
                  />
                </div>
              ) : null}
            </div>
          ) : null}

          {confirmation ? (
            <div className="studio-clarify studio-confirm">
              <div className="studio-clarify-head">
                <MessageSquare size={11} />
                <strong>{t("Anladığım")}</strong>
              </div>
              <p className="studio-confirm-request">
                {confirmation.intent.normalizedRequest || confirmation.intent.understanding}
              </p>
              {confirmation.intent.confidence !== undefined ? (
                <p className="studio-confirm-meta">
                  {t("Confidence")}: {Math.round(confirmation.intent.confidence * 100)}%
                </p>
              ) : null}
              {confirmation.intent.behaviors?.length ? (
                <ul className="studio-confirm-list">
                  {confirmation.intent.behaviors.map((behavior) => (
                    <li key={behavior.id}>
                      <b>{behavior.target}</b>
                      <span className="studio-confirm-tag">
                        {behavior.action} · {behavior.surface}
                      </span>
                      {behavior.details ? ` — ${behavior.details}` : ""}
                      {behavior.acceptance ? ` · ${behavior.acceptance}` : ""}
                    </li>
                  ))}
                </ul>
              ) : null}
              {confirmation.intent.constraints?.length ? (
                <p className="studio-confirm-note">
                  <b>{t("Constraints")}:</b> {confirmation.intent.constraints.join(" · ")}
                </p>
              ) : null}
              {confirmation.intent.assumptions?.length ? (
                <p className="studio-confirm-note">
                  <b>{t("Assumptions")}:</b> {confirmation.intent.assumptions.join(" · ")}
                </p>
              ) : null}
              <div className="studio-confirm-actions">
                <button
                  className="primary-button"
                  onClick={() => {
                    const original = confirmation.original;
                    setConfirmation(null);
                    void askProject(original, false, {
                      confirmed: true,
                      skipClarify: true,
                      intent: confirmation.intent,
                    });
                  }}
                >
                  {t("Confirm and start")}
                </button>
                <button
                  className="ghost-button"
                  onClick={() => {
                    setConfirmation(null);
                    setLastUserStatus("stopped");
                    setChatInput(confirmation.original);
                  }}
                >
                  {t("Edit")}
                </button>
              </div>
            </div>
          ) : null}
          {clarification ? (
            <div className="studio-clarify">
              <div className="studio-clarify-head">
                <MessageSquare size={11} />
                <strong>{t(clarification.request.question)}</strong>
              </div>
              <div className="studio-clarify-options">
                {clarification.request.options.map((option) => (
                  <button
                    key={option.id}
                    onClick={() => {
                      const original = clarification.original;
                      if (option.projectId) {
                        const project = recent.find((item) => item.id === option.projectId);
                        if (project && onOpenProjectWithPrompt) {
                          setClarification(null);
                          setChatInput("");
                          onOpenProjectWithPrompt(project, original);
                          return;
                        }
                        setClarification(null);
                        setChatError(
                          t(
                            "That project is no longer in recent projects. Open it from the project switcher and ask again.",
                          ),
                        );
                        return;
                      }
                      setClarification(null);
                      setChatInput("");
                      const submission = buildClarificationSubmission(
                        original,
                        option.instructionSuffix,
                      );
                      void askProject(submission.instruction, submission.appendUser, {
                        skipClarify: submission.skipClarify,
                      });
                    }}
                  >
                    {t(option.label)}
                  </button>
                ))}
              </div>
              <div className="studio-clarify-foot">
                <button
                  onClick={() => {
                    const original = clarification.original;
                    setClarification(null);
                    const submission = buildClarificationSubmission(original);
                    void askProject(submission.instruction, submission.appendUser, {
                      skipClarify: submission.skipClarify,
                    });
                  }}
                >
                  {t("Send as written")}
                </button>
                <button
                  onClick={() => {
                    setClarification(null);
                    setLastUserStatus("stopped");
                  }}
                >
                  {t("Cancel")}
                </button>
              </div>
            </div>
          ) : null}

          {chatError ? (
            <div className="studio-ai-inline-error">
              <AlertTriangle size={12} />
              <span>
                {readOnlyBlocked
                  ? t(
                      "This request needs project edits, but the current mode is read-only. Switch to Build and run it again. Agent notes under .cie/agent are not project changes.",
                    )
                  : chatError}
              </span>
              {readOnlyBlocked ? (
                <>
                  <button
                    className="studio-chat-retry"
                    onClick={() => {
                      const question = blockedRetryQuestion.trim();
                      if (!question) return;
                      setStudioMode("build");
                      setChatError(null);
                      const shown =
                        [...chatMessages].reverse().find((message) => message.role === "user")
                          ?.content === question;
                      void askProject(question, !shown, {
                        workspaceMode: "build",
                        skipClarify: true,
                      });
                    }}
                    disabled={chatBusy || !blockedRetryQuestion.trim()}
                  >
                    <Play size={10} /> {t("Switch to Build and run")}
                  </button>
                  <button
                    className="studio-chat-retry"
                    onClick={() => openSettings("general")}
                  >
                    <Settings2 size={10} /> {t("Write settings")}
                  </button>
                </>
              ) : null}
            </div>
          ) : null}
        </div>

        {modelNotice ? (
          <div className="studio-model-toast" role="status" aria-live="polite">
            <span className="studio-model-toast-icon">
              <RefreshCw size={14} />
            </span>
            <div className="studio-model-toast-body">
              <strong>{t("Model switched automatically")}</strong>
              <span>
                <code>{modelNotice.from.provider}/{modelNotice.from.model}</code>
                <b>→</b>
                <code>{modelNotice.to.provider}/{modelNotice.to.model}</code>
              </span>
              <small>{modelNotice.reason}</small>
            </div>
            <button onClick={() => setModelNotice(null)} aria-label={t("Dismiss")}>
              <X size={12} />
            </button>
          </div>
        ) : null}

        {chatBusy ? (
          <div
            className={`studio-run-status is-${liveActivity?.mood ?? "thinking"}`}
            data-mood={liveActivity?.mood ?? "thinking"}
            role="status"
            aria-live="polite"
          >
            <div
              key={`orb-${liveActivity?.mood ?? "thinking"}`}
              className="studio-run-status-orb"
              aria-hidden="true"
            >
              <span />
              <span />
              <span />
              <i className="studio-run-status-spark" />
              <Bot size={15} />
            </div>
            <div className="studio-run-status-body">
              <strong
                key={`label-${liveActivity?.label ?? "thinking"}`}
                className="studio-run-status-label"
              >
                {liveActivity?.label ?? t("Thinking…")}
              </strong>
              <small className="studio-run-status-meta">
                {active ? (
                  <span className="run-chip is-model">
                    <Server size={8} />
                    {active.provider}/{active.model}
                  </span>
                ) : null}
                {chatLiveSteps.length > 0 ? (
                  <span key={`steps-${chatLiveSteps.length}`} className="run-chip is-steps">
                    <ListChecks size={8} />
                    {chatLiveSteps.length} {t("steps")}
                  </span>
                ) : null}
                {liveTokens > 0 ? (
                  <span key={`tokens-${Math.round(liveTokens / 500)}`} className="run-chip is-tokens">
                    {formatTokens(liveTokens)} tok
                  </span>
                ) : null}
                {liveActivity?.target ? (
                  <span
                    key={`target-${liveActivity.target}`}
                    className="run-chip is-target"
                    title={liveActivity.target}
                  >
                    <FileCode2 size={8} />
                    <span>{liveActivity.target}</span>
                  </span>
                ) : null}
                <span className="run-chip is-time">{waitSeconds}s</span>
              </small>
            </div>
            <div className="studio-run-status-bars" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
              <i />
            </div>
            <button
              className="primary-button is-stop"
              onClick={() => {
                agentStopRequestedRef.current = true;
                agentAbortRef.current?.abort();
              }}
              title={t("Stop agent")}
            >
              <Square size={12} /> {t("Stop")}
            </button>
          </div>
        ) : null}

        <div
          className={`studio-footer-dock is-${studioMode}`}
          style={{ height: footerHeight }}
        >
          <div
            className="studio-footer-resize"
            onPointerDown={startFooterResize}
            title={t("Drag to resize")}
            role="separator"
            aria-orientation="horizontal"
          />
          <div className="studio-footer-tabs">
            <button
              className={footerTab === "chat" ? "is-active" : ""}
              onClick={() => {
                setFooterTab("chat");
                setConsoleOpen(false);
              }}
            >
              <MessageSquare size={12} /> {t("Chat")}
            </button>
            <button
              className={footerTab === "console" ? "is-active" : ""}
              onClick={() => {
                setFooterTab("console");
                setConsoleOpen(true);
              }}
            >
              <Terminal size={12} /> {t("Console")}
              {jobs.some((job) => job.status === "running") ? (
                <b>{jobs.filter((job) => job.status === "running").length}</b>
              ) : null}
            </button>
            <button
              className={footerTab === "git" ? "is-active" : ""}
              onClick={() => {
                setFooterTab("git");
                setConsoleOpen(false);
              }}
            >
              <GitCompareArrows size={12} /> {t("Git")}
              {footerGit && footerGit.files.length > 0 ? <b>{footerGit.files.length}</b> : null}
            </button>
            <button
              className={`${rightTab === "progress" ? "is-active" : ""} ${
                chatBusy ||
                taskQueue?.status === "running" ||
                taskQueue?.tasks.some((task) => task.status === "in_progress")
                  ? "is-live"
                  : ""
              }`}
              onClick={() =>
                setRightTab((current) => (current === "progress" ? "preview" : "progress"))
              }
              title={t("Project progress")}
            >
              <Network size={12} /> {t("Progress")}
              {taskQueue && taskQueue.tasks.length > 0 ? (
                <b>
                  {taskQueue.tasks.filter((task) => task.status === "done").length}/
                  {taskQueue.tasks.length}
                </b>
              ) : null}
            </button>
            <span className="studio-footer-spacer" />
            <button
              className="studio-footer-collapse"
              onClick={() =>
                setFooterHeight((value) =>
                  value > 420 ? 220 : Math.round(window.innerHeight * 0.55),
                )
              }
              title={footerHeight > 420 ? t("Collapse console/git panel") : t("Expand console/git panel")}
            >
              {footerHeight > 420 ? <Minimize2 size={11} /> : <Maximize2 size={11} />}
            </button>
            <button
              className="studio-footer-collapse"
              onClick={() => setFooterHeight((value) => (value > 240 ? 220 : 320))}
              title={t("Expand or shrink footer")}
            >
              <ChevronUp
                size={11}
                style={{ transform: footerHeight > 240 ? "rotate(180deg)" : undefined }}
              />
            </button>
          </div>
          <div className="studio-footer-body">
            {footerTab === "chat" ? (
              <div className={`studio-composer is-${studioMode}`}>
                {showContinueBanner ? (
                  <div className={`studio-continue-banner${budgetBlocked ? " is-budget" : ""}`}>
                    <div>
                      <strong>
                        {budgetBlocked
                          ? t("Token safety limit reached")
                          : t("Work remaining")}
                      </strong>
                      <small>
                        {t("{count} task(s) left. Continue with a fresh task budget.", {
                          count: incompleteTasks.length,
                        })}
                      </small>
                    </div>
                    <button className="btn btn-primary" onClick={continueRemainingWork}>
                      {t("Continue")}
                    </button>
                  </div>
                ) : null}

          {attachment ? (
            <div className="studio-attachment-chip">
              <Paperclip size={13} />
              <span>{attachment.name}</span>
              <code>{attachment.path}</code>
              <button onClick={() => setAttachment(null)} aria-label={t("Remove attachment")}>
                <X size={11} />
              </button>
            </div>
          ) : null}

          {mentionQuery !== null ? (
            <div className="studio-mention-list" role="listbox" aria-label={t("Mention a file")}>
              <div className="studio-mention-head">
                <AtSign size={11} /> {t("Mention a file")}
              </div>
              {mentionMatches.length > 0 ? (
                mentionMatches.map((filePath) => (
                  <button
                    key={filePath}
                    type="button"
                    onMouseDown={(event) => {
                      event.preventDefault();
                      insertMention(filePath);
                    }}
                  >
                    <FileCode2 size={11} />
                    <span>{filePath}</span>
                  </button>
                ))
              ) : (
                <small>{t("No matching files")}</small>
              )}
            </div>
          ) : null}
          <div className="studio-composer-input-wrap">
            <textarea
              ref={chatTextareaRef}
              value={chatInput}
              onChange={(event) => {
                setChatInput(event.target.value);
                updateMentionQuery(event.target.value, event.target.selectionStart ?? 0);
                if (clarification && event.target.value !== clarification.original) {
                  setClarification(null);
                }
              }}
              onClick={(event) =>
                updateMentionQuery(
                  event.currentTarget.value,
                  event.currentTarget.selectionStart ?? 0,
                )
              }
              onKeyUp={(event) =>
                updateMentionQuery(
                  event.currentTarget.value,
                  event.currentTarget.selectionStart ?? 0,
                )
              }
              onKeyDown={(event) => {
                if (mentionQuery !== null) {
                  if (event.key === "Escape") {
                    event.preventDefault();
                    setMentionQuery(null);
                    return;
                  }
                  if (event.key === "Enter" && mentionMatches.length > 0) {
                    event.preventDefault();
                    insertMention(mentionMatches[0]);
                    return;
                  }
                }
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void askProject();
                }
              }}
              placeholder={modePlaceholder}
              rows={3}
            />
            <div className="studio-input-tools">
              <button
                className="studio-attach-inline"
                onClick={() => taskFileInputRef.current?.click()}
                disabled={assetBusy || chatBusy}
                title={t("Attach a file (PDF, Word, Excel, JSON, text, image)")}
                aria-label={t("Attach a file (PDF, Word, Excel, JSON, text, image)")}
              >
                {assetBusy ? <Loader2 size={15} className="spin" /> : <Paperclip size={15} />}
                <span>{t("File")}</span>
              </button>
              <label className="studio-inline-mode" title={t("Mode")}>
                <select
                  value={studioMode}
                  onChange={(event) => setStudioMode(event.target.value as AiWorkspaceMode)}
                  disabled={chatBusy}
                  aria-label={t("Mode")}
                >
                  <option value="plan">{t("Plan")}</option>
                  <option value="build">{t("Build")}</option>
                </select>
              </label>
              <label className="studio-inline-mode" title={t("Agent profile")}>
                <select
                  className="studio-agent-profile"
                  value={agentProfile}
                  onChange={(event) => setAgentProfile(event.target.value)}
                  disabled={chatBusy}
                  aria-label={t("Agent profile")}
                >
                  {AGENT_PROFILES.map((profile) => (
                    <option key={profile.id} value={profile.id}>
                      {t(profile.label)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <input
              ref={taskFileInputRef}
              type="file"
              hidden
              accept=".pdf,.doc,.docx,.rtf,.xls,.xlsx,.csv,.json,.txt,.md,.html,.htm,image/*"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void attachTaskFile(file);
              }}
            />
            <div className="studio-input-actions">
              <button
                className="studio-search-inline"
                onClick={() => setIndexSearchOpen(true)}
                title={t("Search the project index")}
                aria-label={t("Search project")}
              >
                <Search size={15} />
              </button>
              {renderModelPicker()}
            </div>
            {chatBusy ? (
              <button
                className="studio-send-button is-stop studio-send-inline"
                onClick={() => {
                  agentStopRequestedRef.current = true;
                  void api.ai.stop(analysis.id).catch(() => undefined);
                  agentAbortRef.current?.abort();
                }}
                title={t("Stop agent")}
              >
                <Square size={16} />
              </button>
            ) : (
              <button
                className="studio-send-button studio-send-inline"
                onClick={() => void askProject()}
                disabled={!active || (!chatInput.trim() && !attachment)}
                title={t("Send")}
              >
                <Send size={18} />
              </button>
            )}
          </div>

        </div>
            ) : footerTab === "console" ? (
<div className="studio-bottom">
                <div className="studio-bottom-tabs">
                  <button
                    className={bottomTab === "terminal" ? "is-active" : ""}
                    onClick={() => setBottomTab("terminal")}
                  >
                    <Terminal size={12} /> {t("Terminal")}
                  </button>
                  <button
                    className={bottomTab === "tests" ? "is-active" : ""}
                    onClick={() => setBottomTab("tests")}
                  >
                    <TestTube2 size={12} /> {t("Tests")}
                  </button>
                  <button
                    className={bottomTab === "problems" ? "is-active" : ""}
                    onClick={() => setBottomTab("problems")}
                    title={t("Language server problems")}
                  >
                    <AlertTriangle size={12} /> {t("Problems")}
                  </button>
                  <button
                    className={bottomTab === "checks" ? "is-active" : ""}
                    onClick={() => setBottomTab("checks")}
                  >
                    <CheckCheck size={12} /> {t("Checks")}
                  </button>
                  <button
                    className={bottomTab === "jobs" ? "is-active" : ""}
                    onClick={() => setBottomTab("jobs")}
                  >
                    <Play size={12} /> {t("Background")}
                    {jobs.some((job) => job.status === "running") ? (
                      <span className="studio-job-count">
                        {jobs.filter((job) => job.status === "running").length}
                      </span>
                    ) : null}
                  </button>
                  <span className="studio-bottom-spacer" />
                  {activeTerminal?.result ? (
                    <span className={`studio-exit ${activeTerminal.result.exitCode === 0 ? "ok" : "bad"}`}>
                      {t("exit")} {activeTerminal.result.exitCode ?? "—"} · {activeTerminal.result.durationMs} ms
                    </span>
                  ) : null}
                </div>
  
                {bottomTab === "terminal" ? (
                  <div className="studio-terminal">
                    <div className="studio-terminal-tabs">
                      {terminals.map((terminal) => (
                        <div
                          key={terminal.id}
                          className={`studio-terminal-tab ${
                            terminal.id === activeTerminalId ? "is-active" : ""
                          }`}
                        >
                          <button onClick={() => setActiveTerminalId(terminal.id)}>
                            <Terminal size={9} />
                            {terminal.title}
                            {terminal.busy ? <i /> : null}
                          </button>
                          <button
                            className="studio-terminal-tab-close"
                            onClick={() => closeTerminal(terminal.id)}
                            aria-label={t("Close terminal")}
                          >
                            <X size={8} />
                          </button>
                        </div>
                      ))}
                      <button className="studio-terminal-new" onClick={newTerminal} title={t("New terminal")}>
                        <Plus size={11} />
                      </button>
                      <button
                        className="studio-terminal-new studio-terminal-new-shell"
                        onClick={() => void newShellTerminal()}
                        title={t("New interactive shell")}
                      >
                        <Terminal size={10} />
                      </button>
                    </div>
                    {activeTerminal?.kind === "shell" ? (
                      <div className="studio-shell-panel">
                        <div className="studio-shell-head">
                          <span>
                            <Terminal size={10} /> {t("Interactive shell")}
                            <code>{analysis.rootPath}</code>
                          </span>
                          <button
                            onClick={() => activeTerminal && stopTerminal(activeTerminal.id)}
                            title={t("Send Ctrl+C")}
                          >
                            <Square size={10} /> {t("Ctrl+C")}
                          </button>
                          <button onClick={() => activeTerminal && closeTerminal(activeTerminal.id)}>
                            {t("Close shell")}
                          </button>
                        </div>
                        {activeTerminal.serverId ? (
                          <ShellTerminalView
                            projectId={analysis.id}
                            sessionId={activeTerminal.serverId}
                            onExit={() =>
                              activeTerminal &&
                              updateTerminal(activeTerminal.id, { shellStatus: "exited" })
                            }
                            onError={(message) => setError(message)}
                          />
                        ) : (
                          <div className="studio-shell-loading">
                            <Loader2 size={13} className="spin" /> {t("Starting shell…")}
                          </div>
                        )}
                      </div>
                    ) : (
                      <>
                    <div className="studio-terminal-cwd" title={analysis.rootPath}>
                      <Terminal size={10} />
                      <span>{t("Working directory")}</span>
                      <code>{analysis.rootPath}</code>
                    </div>
                    {terminalInputOpen ? (
                    <div className="studio-command-row">
                      <span>$</span>
                      <input
                        value={activeTerminal?.command ?? ""}
                        onChange={(event) =>
                          activeTerminal &&
                          updateTerminal(activeTerminal.id, { command: event.target.value })
                        }
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            void runCommand();
                          } else if (event.key === "ArrowUp") {
                            event.preventDefault();
                            navigateCommandHistory(1);
                          } else if (event.key === "ArrowDown") {
                            event.preventDefault();
                            navigateCommandHistory(-1);
                          }
                        }}
                        placeholder={t("Type a command and press Enter…")}
                        spellCheck={false}
                      />
                      {activeTerminal?.busy ? (
                        <button
                          className="is-stop"
                          onClick={() => activeTerminal && stopTerminal(activeTerminal.id)}
                          title={t("Stop command")}
                        >
                          <Square size={12} /> {t("Stop")}
                        </button>
                      ) : (
                        <button
                          onClick={() => void runCommand()}
                          disabled={!activeTerminal?.command.trim()}
                        >
                          <Play size={12} /> {t("Run")}
                        </button>
                      )}
                      <button
                        onClick={() => void startBackgroundCommand()}
                        disabled={!activeTerminal?.command.trim()}
                        title={t("Run in background")}
                      >
                        <Play size={11} /> {t("Background")}
                      </button>
                    </div>
                    ) : (
                      <button
                        className="studio-terminal-input-toggle"
                        onClick={() => setTerminalInputOpen(true)}
                      >
                        <ChevronDown size={10} /> {t("Show command input")}
                        <small>{t("Output only · open the input when you need to run a command.")}</small>
                      </button>
                    )}
                    <div className="studio-command-tools">
                      <label className="studio-terminal-search">
                        <Search size={9} />
                        <input
                          value={terminalSearch}
                          onChange={(event) => setTerminalSearch(event.target.value)}
                          placeholder={t("Search output…")}
                          spellCheck={false}
                        />
                        {terminalSearchQuery ? (
                          <span>
                            {terminalSearchMatches.length} {t("matching lines")}
                          </span>
                        ) : null}
                        {terminalSearchQuery ? (
                          <button onClick={() => setTerminalSearch("")} aria-label={t("Clear search")}>
                            <X size={8} />
                          </button>
                        ) : null}
                      </label>
                      <button
                        className={commandHistoryOpen ? "is-active" : ""}
                        onClick={() => setCommandHistoryOpen((value) => !value)}
                        title={t("Command history")}
                      >
                        <History size={9} /> {t("History")}
                        {commandHistory.length > 0 ? <small>{commandHistory.length}</small> : null}
                      </button>
                      <button
                        onClick={() =>
                          activeTerminal && toggleCommandFavorite(activeTerminal.command)
                        }
                        disabled={!activeTerminal?.command.trim()}
                        title={t("Toggle favorite command")}
                      >
                        <Star
                          size={9}
                          className={
                            activeTerminal?.command.trim() &&
                            commandFavorites.includes(activeTerminal.command.trim())
                              ? "is-favorite"
                              : ""
                          }
                        />
                        {t("Favorite")}
                      </button>
                      {terminalInputOpen ? (
                        <button
                          onClick={() => setTerminalInputOpen(false)}
                          title={t("Hide command input")}
                        >
                          <ChevronUp size={9} /> {t("Hide input")}
                        </button>
                      ) : null}
                      <span>{t("Use ↑ / ↓ for history")}</span>
                    </div>
                    {commandHistoryOpen ? (
                      <div className="studio-command-history">
                        {commandFavorites.length > 0 ? (
                          <>
                            <span className="studio-command-history-label">
                              <Star size={8} /> {t("Favorites")}
                            </span>
                            {commandFavorites.map((item) => (
                              <div key={`favorite-${item}`} className="studio-command-history-row">
                                <button
                                  className="studio-command-history-run"
                                  onClick={() => {
                                    if (!activeTerminal) return;
                                    setCommandHistoryOpen(false);
                                    void runCommand(item, activeTerminal.id);
                                  }}
                                  title={t("Run command")}
                                >
                                  <Play size={8} />
                                  <code>{item}</code>
                                </button>
                                <button
                                  className="studio-command-history-star is-favorite"
                                  onClick={() => toggleCommandFavorite(item)}
                                  title={t("Remove favorite")}
                                >
                                  <Star size={8} />
                                </button>
                              </div>
                            ))}
                          </>
                        ) : null}
                        <span className="studio-command-history-label">
                          <History size={8} /> {t("Recent commands")}
                        </span>
                        {commandHistory.length === 0 ? (
                          <em>{t("No commands yet.")}</em>
                        ) : (
                          commandHistory.slice(0, 12).map((item) => (
                            <div key={`history-${item}`} className="studio-command-history-row">
                              <button
                                className="studio-command-history-run"
                                onClick={() => {
                                  if (!activeTerminal) return;
                                  setCommandHistoryOpen(false);
                                  void runCommand(item, activeTerminal.id);
                                }}
                                title={t("Run command")}
                              >
                                <Play size={8} />
                                <code>{item}</code>
                              </button>
                              <button
                                className={`studio-command-history-star ${
                                  commandFavorites.includes(item) ? "is-favorite" : ""
                                }`}
                                onClick={() => toggleCommandFavorite(item)}
                                title={t("Toggle favorite command")}
                              >
                                <Star size={8} />
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    ) : null}
                    {devCommands.length > 0 ? (
                      <div className="studio-dev-commands">
                        <span>
                          <Server size={9} /> {t("Dev server")}
                        </span>
                        {devCommands.map((suggestion) => (
                          <button
                            key={suggestion.command}
                            className={suggestion.purpose === "install" ? "is-install" : ""}
                            onClick={() =>
                              void startBackgroundCommand(
                                suggestion.command,
                                suggestion.purpose !== "install",
                              )
                            }
                            title={`${suggestion.command} · ${t("Runs in the background")}`}
                          >
                            {suggestion.purpose === "install" ? <Download size={8} /> : <Play size={8} />}
                            {t(suggestion.label)}
                          </button>
                        ))}
                      </div>
                    ) : null}
                    <div className="studio-quick-commands">
                      {quickCommands.map((quick) => (
                        <button
                          key={quick}
                          onClick={() => void runCommand(quick)}
                          disabled={activeTerminal?.busy}
                        >
                          {quick}
                        </button>
                      ))}
                      <span>{t("Commands run in the project root. Long commands can be stopped.")}</span>
                      {activeTerminal?.output ? (
                        <button
                          onClick={() => {
                            if (!activeTerminal) return;
                            terminalOutputRef.current[activeTerminal.id] = "";
                            updateTerminal(activeTerminal.id, { output: "", result: null });
                          }}
                        >
                          {t("Clear")}
                        </button>
                      ) : null}
                    </div>
                    <pre className="studio-terminal-output">
                      {displayedTerminalOutput}
                    </pre>
                      </>
                    )}
                  </div>
                ) : bottomTab === "tests" ? (
                  <div className="studio-tests-panel">
                    <div className="studio-tests-head">
                      <div>
                        <strong>{testDiscovery?.framework ?? t("No test framework detected")}</strong>
                        <span>
                          {t("{count} test files", { count: testDiscovery?.testFileCount ?? 0 })}
                        </span>
                      </div>
                      <div className="studio-test-head-actions">
                        <button
                          className="studio-test-timeout"
                          onClick={() => openSettings("editor")}
                          title={t("Test timeout")}
                        >
                          <Settings2 size={10} /> {t("{minutes} min", { minutes: testTimeout / 60 })}
                        </button>
                        {testBusy ? (
                          <button className="primary-button is-stop" onClick={stopTests}>
                            <Square size={12} /> {t("Stop")}
                          </button>
                        ) : (
                          <button
                            className="primary-button"
                            onClick={() => void runTests()}
                            disabled={!testCommand.trim()}
                          >
                            <Play size={12} /> {t("Run tests")}
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="studio-test-commands">
                      {(testDiscovery?.commands ?? []).map((commandItem) => (
                        <button
                          key={commandItem}
                          className={testCommand === commandItem ? "is-active" : ""}
                          onClick={() => setTestCommand(commandItem)}
                        >
                          {commandItem}
                        </button>
                      ))}
                      {testDiscovery && testDiscovery.commands.length === 0 ? (
                        <span>{t("No test command detected.")}</span>
                      ) : null}
                    </div>
  
                    {(testDiscovery?.testFiles.length ?? 0) > 0 ? (
                      <details className="studio-test-files">
                        <summary>{t("Browse test files")}</summary>
                        <div>
                          {testDiscovery?.testFiles.map((file) => (
                            <button key={file} onClick={() => void openFile(file)} title={file}>
                              {file}
                            </button>
                          ))}
                        </div>
                      </details>
                    ) : null}

                    {testResult ? (
                      <div className="studio-test-result">
                        <div className="studio-test-summary">
                          <span className="is-pass">{testResult.summary.passed} {t("passed")}</span>
                          <span className="is-fail">{testResult.summary.failed} {t("failed")}</span>
                          <span className="is-skip">{testResult.summary.skipped} {t("skipped")}</span>
                          <span className="is-total">{testResult.summary.total} {t("total")}</span>
                          {!testResult.parsed ? <em>{t("Summary not parsed")}</em> : null}
                          {testResult.summary.failed > 0 ? (
                            <button
                              className="studio-test-fix"
                              onClick={() => void askProject(testFailuresPrompt(), true, { skipClarify: true })}
                              disabled={chatBusy}
                            >
                              <WandSparkles size={11} /> {t("Fix failures with agent")}
                            </button>
                          ) : null}
                        </div>
                        {testResult.failures.length > 0 ? (
                          <div className="studio-test-failures">
                            {testResult.failures.slice(0, 24).map((failure, index) => (
                              <button
                                key={`${failure.name}-${index}`}
                                onClick={() => failure.file && void openFileAt(failure.file, failure.line)}
                                title={failure.message}
                              >
                                <span>{failure.name}</span>
                                {failure.file ? (
                                  <small>
                                    {failure.file}
                                    {failure.line ? `:${failure.line}` : ""}
                                  </small>
                                ) : null}
                              </button>
                            ))}
                          </div>
                        ) : null}
                        <pre className="studio-test-output">
                          {testOutput ||
                            `${testResult.stdout}${testResult.stderr ? `\n${testResult.stderr}` : ""}`}
                        </pre>
                        <span className="studio-test-time">
                          {t("exit")} {testResult.exitCode ?? "—"} · {testResult.durationMs} ms
                          {testResult.timedOut ? ` · ${t("timed out")}` : ""}
                        </span>
                      </div>
                    ) : testBusy ? (
                      <pre className="studio-test-output is-live">
                        {testOutput || t("Running tests…")}
                      </pre>
                    ) : (
                      <div className="studio-test-empty">
                        <TestTube2 size={18} />
                        <span>
                          {testDiscovery?.hasTests
                            ? t("Run the detected test command to see pass/fail results.")
                            : t("No test files were detected. You can generate a new test file with AI.")}
                        </span>
                      </div>
                    )}
  
                    <div className="studio-test-generate">
                      <div className="studio-test-generate-head">
                        <strong>{t("Generate tests with AI")}</strong>
                        <span>{activeFile ?? t("Select a source file first")}</span>
                      </div>
                      <div className="studio-test-generate-row">
                        <input
                          value={testGenInstruction}
                          onChange={(event) => setTestGenInstruction(event.target.value)}
                          placeholder={t("Optional: focus on edge cases, validation, or a specific function.")}
                        />
                        <button
                          className="action-button"
                          onClick={() => void generateTests()}
                          disabled={!active || !activeFile || testGenBusy}
                        >
                          {testGenBusy ? <Loader2 size={12} className="spin" /> : <WandSparkles size={12} />}
                          {t("Generate tests")}
                        </button>
                      </div>
                      {testGenResult ? (
                        <div className="studio-test-gen-result">
                          <div className="studio-test-gen-meta">
                            <strong>{testGenResult.testFilePath}</strong>
                            <span>{testGenResult.explanation}</span>
                          </div>
                          <div className="studio-diff studio-test-gen-diff">
                            {testGenDiff.map((part, partIndex) => (
                              <div key={partIndex} className="is-add">
                                {part.value
                                  .split("\n")
                                  .filter((line, lineIndex, lines) => lineIndex < lines.length - 1 || line.length > 0)
                                  .map((line, lineIndex) => (
                                    <div key={lineIndex} className="studio-diff-line">
                                      <span>+</span>
                                      {line}
                                    </div>
                                  ))}
                              </div>
                            ))}
                          </div>
                          <div className="studio-test-gen-actions">
                            <button className="action-button primary" onClick={() => void createTestFile()} disabled={saving}>
                              <Save size={12} /> {t("Create test file")}
                            </button>
                            <button className="action-button" onClick={() => setTestGenResult(null)}>
                              {t("Discard")}
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  </div>
                ) : bottomTab === "problems" ? (
                  <ProblemsPanel
                    projectId={analysis.id}
                    files={openTabs}
                    activeFile={activeFile}
                    contents={contents}
                    refreshToken={quickOpenNonce}
                    onOpen={(filePath, line, character) => {
                      void openFileAt(filePath, line, character);
                    }}
                  />
                ) : bottomTab === "checks" ? (
                  <div className="studio-checks-panel">
                    <div className="studio-checks-head">
                      <div>
                        <strong>{t("Quality checks")}</strong>
                        <span>
                          {analysis.tooling
                            ? t("Detected from project manifests")
                            : t("No tooling profile detected")}
                        </span>
                      </div>
                      <button
                        className="studio-check-settings"
                        onClick={() => openSettings("editor")}
                        title={t("Check settings")}
                      >
                        <Settings2 size={10} /> {t("Check settings")}
                      </button>
                    </div>
                    <div className="studio-check-groups">
                      {checkGroups.map((group) =>
                        group.commands.length > 0 ? (
                          <div key={group.label} className="studio-check-group">
                            <span>{group.label}</span>
                            {group.commands.map((command) => (
                              <button
                                key={command}
                                onClick={() => void runCheck(command)}
                                disabled={checkBusy}
                                title={command}
                              >
                                {command}
                              </button>
                            ))}
                          </div>
                        ) : null,
                      )}
                    </div>
                    <div className="studio-check-actions">
                      <button
                        onClick={() => void runSyntaxCheck(undefined, true)}
                        disabled={!activeFile || syntaxBusy}
                        title={activeFile ?? t("Open a file first")}
                      >
                        {syntaxBusy ? <Loader2 size={10} className="spin" /> : <CheckCheck size={10} />}
                        {t("Syntax check active file")}
                      </button>
                      <button onClick={() => void scanDuplicates()} disabled={duplicationBusy}>
                        {duplicationBusy ? <Loader2 size={10} className="spin" /> : <Copy size={10} />}
                        {t("Scan code duplication")}
                      </button>
                      <button
                        onClick={() => void inspectPreview()}
                        disabled={browserCheckBusy || !effectivePreviewPath}
                        title={effectivePreviewPath || t("No HTML preview found")}
                      >
                        {browserCheckBusy ? <Loader2 size={10} className="spin" /> : <Eye size={10} />}
                        {t("Inspect preview")}
                      </button>
                      <button
                        onClick={() => void checkGame()}
                        disabled={browserCheckBusy || (!effectivePreviewPath && !livePreviewUrl)}
                        title={t("Check canvas, FPS and game controls")}
                      >
                        {browserCheckBusy ? <Loader2 size={10} className="spin" /> : <Gamepad2 size={10} />}
                        {t("Check game")}
                      </button>
                    </div>
                    {browserCheckError ? (
                      <div className="studio-ai-inline-error">
                        <AlertTriangle size={12} /> {browserCheckError}
                      </div>
                    ) : null}
                    {browserCheck ? (
                      <div className={`studio-browser-check ${browserCheck.ok ? "is-ok" : "is-fail"}`}>
                        <div className="studio-browser-check-head">
                          <strong>
                            {browserCheck.ok ? <CheckCircle2 size={11} /> : <AlertTriangle size={11} />}
                            {browserCheck.ok ? t("Preview check passed") : t("Preview check found problems")}
                          </strong>
                          <span>
                            {gameEngine ? `${gameEngine} · ` : ""}
                            {browserCheck.metrics.title || browserCheck.path} · {browserCheck.metrics.viewport.width}×
                            {browserCheck.metrics.viewport.height} · {browserCheck.metrics.buttons} {t("buttons")} ·{" "}
                            {browserCheck.metrics.inputs} {t("inputs")}
                            {browserCheck.metrics.canvases > 0
                              ? ` · ${browserCheck.metrics.canvases} canvas${
                                  browserCheck.metrics.fps ? ` · ${browserCheck.metrics.fps} fps` : ""
                                }`
                              : ""}
                          </span>
                          <button onClick={() => setBrowserCheck(null)}>{t("Clear")}</button>
                        </div>
                        <div className="studio-browser-check-steps">
                          {browserCheck.steps.map((step) => (
                            <div key={step.index} className={step.ok ? "is-ok" : "is-fail"}>
                              <span>{step.index}</span>
                              <strong>{step.action}</strong>
                              <small>{step.detail}</small>
                            </div>
                          ))}
                        </div>
                        {browserCheck.consoleErrors.length > 0 || browserCheck.pageErrors.length > 0 ? (
                          <pre className="studio-browser-check-errors">
                            {[...browserCheck.consoleErrors, ...browserCheck.pageErrors].join("\n")}
                          </pre>
                        ) : null}
                        {browserCheck.metrics.horizontalOverflow ? (
                          <div className="studio-browser-check-warning">
                            {t("Horizontal overflow detected at this viewport.")}
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    <div className="studio-project-tools">
                      <div className="studio-project-tools-head">
                        <strong>
                          <ListChecks size={10} /> {t("Project tools")}
                        </strong>
                        <span>
                          {projectTools?.tools.length ?? 0} {t("saved")}
                        </span>
                        <button
                          onClick={() => {
                            setProjectToolsBusy(true);
                            void api
                              .projectTools(analysis.id)
                              .then(setProjectTools)
                              .catch(() => undefined)
                              .finally(() => setProjectToolsBusy(false));
                          }}
                          disabled={projectToolsBusy}
                        >
                          {projectToolsBusy ? <Loader2 size={9} className="spin" /> : <RefreshCw size={9} />}
                          {t("Refresh")}
                        </button>
                      </div>
                      {projectTools && projectTools.tools.length > 0 ? (
                        <div className="studio-project-tools-list">
                          {projectTools.tools.map((tool) => (
                            <div key={tool.name}>
                              <strong>{tool.name}</strong>
                              <p>{tool.description}</p>
                              <code>{tool.command}</code>
                              <small>
                                {tool.tags.join(" · ")} · {tool.successCount}✓ / {tool.failureCount}✕
                              </small>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p>
                          {t(
                            "No saved tools yet. Scripts added under .cie/agent/tools are auto-registered and can be reused by run_project_tool.",
                          )}
                        </p>
                      )}
                    </div>

                    {checkBusy ? (
                      <div className="studio-check-running">
                        <Loader2 size={11} className="spin" />
                        <code>{checkCommand}</code>
                        <button onClick={stopCheck} className="is-stop">
                          <Square size={10} /> {t("Stop")}
                        </button>
                      </div>
                    ) : null}
                    {duplicationBusy ? (
                      <div className="studio-check-running">
                        <Loader2 size={11} className="spin" />
                        <code>{t("Scanning duplicated blocks…")}</code>
                      </div>
                    ) : duplication ? (
                      <div className="studio-duplication-panel">
                        <div className="studio-duplication-summary">
                          <strong>{t("Duplication")}</strong>
                          <span>
                            {duplication.blocks.length} {t("blocks")} · {duplication.duplicatedLines}{" "}
                            {t("duplicated lines")}
                          </span>
                          <button onClick={() => setDuplication(null)}>{t("Clear")}</button>
                        </div>
                        <div className="studio-duplication-list">
                          {duplication.blocks.slice(0, 20).map((block) => (
                            <details key={block.hash}>
                              <summary>
                                {block.lines} {t("lines")} · {block.occurrences.length}{" "}
                                {t("occurrences")}
                              </summary>
                              <pre>{block.sample}</pre>
                              <div className="studio-duplication-locations">
                                {block.occurrences.map((occurrence) => (
                                  <button
                                    key={`${occurrence.path}-${occurrence.startLine}`}
                                    onClick={() => void openFile(occurrence.path)}
                                    title={occurrence.path}
                                  >
                                    {occurrence.path}:{occurrence.startLine}-{occurrence.endLine}
                                  </button>
                                ))}
                              </div>
                            </details>
                          ))}
                        </div>
                      </div>
                    ) : null}
                    <div className="studio-check-output-head">
                      <span>{t("Output")}</span>
                      {checkResult ? (
                        <span className={`studio-exit ${checkResult.exitCode === 0 ? "ok" : "bad"}`}>
                          {t("exit")} {checkResult.exitCode ?? "—"} · {checkResult.durationMs} ms
                        </span>
                      ) : null}
                      {checkOutput ? (
                        <button
                          onClick={() => {
                            checkOutputRef.current = "";
                            setCheckOutput("");
                            setCheckResult(null);
                          }}
                        >
                          {t("Clear")}
                        </button>
                      ) : null}
                    </div>
                    <pre className="studio-check-output">
                      {checkOutput ||
                        (checkBusy
                          ? t("Running…")
                          : checkResult
                            ? t("No output.")
                            : t("Select a check to run."))}
                    </pre>
                  </div>
                ) : bottomTab === "jobs" ? (
                  <div className="studio-jobs-panel">
                    <div className="studio-jobs-head">
                      <div>
                        <strong>{t("Background jobs")}</strong>
                        <span>
                          {jobs.filter((job) => job.status === "running").length} {t("running")}
                        </span>
                      </div>
                      <button onClick={() => void refreshJobs()}>{t("Refresh")}</button>
                    </div>
                    {jobError ? (
                      <div className="studio-ai-inline-error">
                        <AlertTriangle size={12} /> {jobError}
                      </div>
                    ) : null}
                    {jobs.length === 0 ? (
                      <div className="studio-task-empty">
                        <Play size={16} />
                        <span>{t("No background jobs. Start one from the Terminal tab.")}</span>
                      </div>
                    ) : (
                      <div className="studio-jobs-list">
                        {jobs.map((job) => {
                          const running = job.status === "running";
                          const ended = job.endedAt ? new Date(job.endedAt).getTime() : Date.now();
                          const duration = Math.max(0, ended - new Date(job.startedAt).getTime());
                          const statusLabel =
                            job.status === "running"
                              ? t("Running")
                              : job.status === "exited" || job.status === "stopped"
                                ? t("Stopped")
                                : t("Failed");
                          return (
                            <details key={job.id} className={`studio-job ${running ? "is-running" : ""}`} open={running}>
                              <summary className="studio-job-summary">
                                <span className={`studio-job-status is-${job.status}`}>
                                  <span className="studio-job-dot" />
                                  {statusLabel}
                                </span>
                                <code className="studio-job-command" title={job.command}>
                                  {job.command}
                                </code>
                                <span className="studio-job-meta">
                                  {job.pid ? `PID ${job.pid} · ` : ""}
                                  {Math.round(duration / 1000)}s
                                </span>
                                <span className="studio-job-actions">
                                  {running ? (
                                    <button
                                      className="studio-job-stop"
                                      onClick={(event) => {
                                        event.preventDefault();
                                        event.stopPropagation();
                                        void stopJob(job.id);
                                      }}
                                      title={t("Stop this background job")}
                                    >
                                      <Square size={10} /> {t("Stop")}
                                    </button>
                                  ) : (
                                    <button
                                      onClick={(event) => {
                                        event.preventDefault();
                                        event.stopPropagation();
                                        void removeJob(job.id);
                                      }}
                                    >
                                      {t("Remove")}
                                    </button>
                                  )}
                                </span>
                              </summary>
                              {running && (job.urls?.length ?? 0) > 0 ? (
                                <div className="studio-job-urls">
                                  <span className="studio-job-urls-label">
                                    <Server size={10} /> {t("URL")}
                                  </span>
                                  {job.urls?.map((url) => (
                                    <a
                                      key={url}
                                      className="studio-job-url"
                                      href={url}
                                      target="_blank"
                                      rel="noreferrer"
                                      title={t("Open local URL")}
                                    >
                                      {url.replace(/^https?:\/\//, "")} <ExternalLink size={8} />
                                    </a>
                                  ))}
                                  <button
                                    className="studio-job-preview"
                                    onClick={(event) => {
                                      event.preventDefault();
                                      setLivePreviewUrl(job.urls?.[0] ?? "");
                                      setRightTab("preview");
                                    }}
                                  >
                                    <Eye size={10} /> {t("Open in Preview")}
                                  </button>
                                </div>
                              ) : null}
                              <pre>{jobOutputs[job.id] || job.output || t("No output yet.")}</pre>
                            </details>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="studio-footer-git">
                <div className="studio-footer-git-head">
                  <strong>
                    <GitCompareArrows size={12} /> {t("Git")}
                  </strong>
                  <button
                    onClick={() => {
                      setFooterGitBusy(true);
                      setFooterGitError(null);
                      void api
                        .gitStatus(analysis.id)
                        .then(setFooterGit)
                        .catch((error: unknown) =>
                          setFooterGitError(
                            error instanceof Error ? error.message : t("Could not load Git status."),
                          ),
                        )
                        .finally(() => setFooterGitBusy(false));
                    }}
                  >
                    <RefreshCw size={10} /> {t("Refresh")}
                  </button>
                </div>
                {footerGitBusy ? (
                  <div className="studio-footer-empty">
                    <Loader2 size={14} className="spin" /> {t("Loading…")}
                  </div>
                ) : footerGitError ? (
                  <div className="studio-footer-empty is-error">
                    <AlertTriangle size={14} /> {footerGitError}
                  </div>
                ) : footerGit ? (
                  <>
                    <GitActions
                      projectId={analysis.id}
                      status={footerGit}
                      onChanged={() => setFooterGitRefresh((value) => value + 1)}
                    />
                    <GitSummary status={footerGit} />
                    <div className="studio-footer-git-files">
                      {footerGit.files.length > 0 ? (
                        footerGit.files.slice(0, 80).map((file) => (
                          <button
                            key={file.path}
                            onClick={() => void openFile(file.path)}
                            title={file.path}
                          >
                            <span className={`is-${file.status}`}>{file.status}</span>
                            <code>{file.path}</code>
                          </button>
                        ))
                      ) : (
                        <p>{t("Working tree is clean. There are no uncommitted changes to review.")}</p>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="studio-footer-empty">{t("Git status is unavailable.")}</div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="studio-right-panel">
        <div className="studio-right-tabs">
          <button
            className={rightTab === "preview" ? "is-active" : ""}
            onClick={() => setRightTab("preview")}
          >
            <Eye size={11} /> {t("Preview")}
          </button>
          <button
            className={rightTab === "details" ? "is-active" : ""}
            onClick={() => setRightTab("details")}
          >
            <Info size={11} /> {t("Details")}
          </button>
          <button
            className={rightTab === "tools" ? "is-active" : ""}
            onClick={() => setRightTab("tools")}
          >
            <ListChecks size={11} /> {t("Tools")}
          </button>
          <button
            className={rightTab === "checkpoints" ? "is-active" : ""}
            onClick={() => setRightTab("checkpoints")}
          >
            <History size={11} /> {t("Checkpoints")}
          </button>
          <button
            className={rightTab === "system" ? "is-active" : ""}
            onClick={() => setRightTab("system")}
          >
            <Monitor size={11} /> {t("System")}
          </button>
          {rightTab === "progress" ? (
            <button
              className="is-active"
              onClick={() => setRightTab("preview")}
              title={t("Close")}
            >
              <Network size={11} /> {t("Progress")} <X size={9} />
            </button>
          ) : null}
          {showRunTab ? (
            <button
              className={rightTab === "run" ? "is-active" : ""}
              onClick={() => setRightTab("run")}
            >
              <Terminal size={11} /> {t("Run")}
            </button>
          ) : null}
          {showChangesTab ? (
            <button
              className={rightTab === "changes" ? "is-active" : ""}
              onClick={() => setRightTab("changes")}
            >
              <GitCompareArrows size={11} /> {t("Changes")}
              {agentChangeReport ? <b>{agentChangeReport.summary.changedFiles}</b> : null}
            </button>
          ) : null}
          {openTabs.map((filePath) => (
            <div key={filePath} className={`studio-right-tab ${rightTab === filePath ? "is-active" : ""}`}>
              <button
                onClick={() => {
                  setActiveFile(filePath);
                  setRightTab(filePath);
                }}
                title={filePath}
              >
                {filePath.split("/").pop()}
                {contents[filePath] !== savedContents[filePath] ? <i /> : null}
              </button>
              <button
                className="studio-right-tab-close"
                onClick={() => closeTab(filePath)}
                aria-label={t("Close")}
              >
                <X size={9} />
              </button>
            </div>
          ))}
          {rightTab === "assets" ? (
            <button className="is-active" onClick={() => setRightTab("preview")}>
              <Library size={11} /> {t("Assets")} <X size={9} />
            </button>
          ) : null}
          {!showRunTab || !showChangesTab || rightTab !== "assets" ? (
            <details className="studio-right-more" ref={rightMoreRef}>
              <summary title={t("More panels")}>
                <MoreHorizontal size={12} />
              </summary>
              <div className="studio-right-more-menu">
                <button
                  onClick={(event) => {
                    setRightTab("details");
                    event.currentTarget.closest("details")?.removeAttribute("open");
                  }}
                >
                  <Info size={11} /> {t("Details")}
                </button>
                <button
                  onClick={(event) => {
                    setRightTab("tools");
                    event.currentTarget.closest("details")?.removeAttribute("open");
                  }}
                >
                  <ListChecks size={11} /> {t("Tools")}
                </button>
                <button
                  onClick={(event) => {
                    setRightTab("checkpoints");
                    event.currentTarget.closest("details")?.removeAttribute("open");
                  }}
                >
                  <History size={11} /> {t("Checkpoints")}
                </button>
                <button
                  onClick={(event) => {
                    setRightTab("system");
                    event.currentTarget.closest("details")?.removeAttribute("open");
                  }}
                >
                  <Monitor size={11} /> {t("System")}
                </button>
                {!showRunTab ? (
                  <button
                    onClick={(event) => {
                      setRightTab("run");
                      event.currentTarget.closest("details")?.removeAttribute("open");
                    }}
                  >
                    <Terminal size={11} /> {t("Run")}
                  </button>
                ) : null}
                {!showChangesTab ? (
                  <button
                    onClick={(event) => {
                      setRightTab("changes");
                      event.currentTarget.closest("details")?.removeAttribute("open");
                    }}
                  >
                    <GitCompareArrows size={11} /> {t("Changes")}
                  </button>
                ) : null}
                {rightTab !== "assets" ? (
                  <button
                    onClick={(event) => {
                      setRightTab("assets");
                      event.currentTarget.closest("details")?.removeAttribute("open");
                    }}
                  >
                    <Library size={11} /> {t("Assets")}
                  </button>
                ) : null}
              </div>
            </details>
          ) : null}
          {rightTab !== "preview" && rightTab !== "live" && rightTab !== "run" && rightTab !== "changes" && rightTab !== "assets" && rightTab !== "progress" && rightTab !== "details" && rightTab !== "tools" && rightTab !== "checkpoints" && rightTab !== "system" && activeFile ? (
            <>
              <button
                className="studio-right-icon"
                onClick={() => void formatActiveFile()}
                disabled={formatting}
                title={t("Format file")}
              >
                {formatting ? <Loader2 size={11} className="spin" /> : <Wand2 size={11} />}
              </button>
              <button
                className="studio-right-icon"
                onClick={() => startRename(activeFile)}
                title={t("Rename or move")}
              >
                <Pencil size={11} />
              </button>
              <button
                className="studio-right-icon is-danger"
                onClick={() => startDelete(activeFile)}
                title={t("Delete file")}
              >
                <Trash2 size={11} />
              </button>
            </>
          ) : null}
          {rightTab !== "preview" && rightTab !== "live" && rightTab !== "run" && rightTab !== "changes" && rightTab !== "assets" && rightTab !== "progress" && rightTab !== "details" && rightTab !== "tools" && rightTab !== "checkpoints" && rightTab !== "system" ? (
            <button
              className="studio-right-save"
              onClick={() => void saveFile()}
              disabled={!dirty || saving}
            >
              {saving ? <Loader2 size={11} className="spin" /> : <Save size={11} />}
              {t("Save")}
            </button>
          ) : null}
        </div>

        <div className="studio-right-body">
          {rightTab === "progress" ? (
            <ProjectProgressPanel
              analysis={analysis}
              queue={taskQueue}
              history={taskHistory}
              busy={progressRefreshing}
              runActive={chatBusy}
              onRefresh={() => {
                setProgressRefreshing(true);
                void api.tasks
                  .get(analysis.id)
                  .then((result) => {
                    setTaskQueue(result.queue);
                    setTaskHistory(result.history ?? []);
                  })
                  .catch(() => undefined)
                  .finally(() => setProgressRefreshing(false));
              }}
              onClose={() => setRightTab("preview")}
              onOpenFile={(path, line) => void openFileAt(path, line)}
              onRetryFailed={continueRemainingWork}
            />
          ) : rightTab === "run" ? (
            <div className="studio-run-panel">
              <div className="studio-run-head">
                <span>
                  <Terminal size={11} /> {t("Run output")}
                </span>
                {runResult ? (
                  <b
                    className={
                      runResult.exitCode === null
                        ? "is-running"
                        : runResult.exitCode === 0
                          ? "is-ok"
                          : "is-fail"
                    }
                  >
                    {runResult.exitCode === null
                      ? t("Running…")
                      : runResult.exitCode === 0
                        ? t("Passed")
                        : t("Failed")}
                  </b>
                ) : null}
              </div>
              {runResult ? (
                <>
                  <div className="studio-run-meta">
                    <code>{runResult.command}</code>
                    <span>{runResult.cwd}</span>
                    {runResult.source === "agent" ? <span>{t("Agent")}</span> : null}
                    {runResult.exitCode !== null ? (
                      <span>
                        {t("Exit")} {runResult.exitCode} · {runResult.durationMs} ms
                      </span>
                    ) : null}
                  </div>
                  <pre className="studio-run-output">
                    {runResult.output || t("No output yet.")}
                  </pre>
                </>
              ) : (
                <div className="studio-preview-empty">
                  <Terminal size={18} />
                  <span>{t("Run a command or ask the agent to run tests to see output here.")}</span>
                </div>
              )}
            </div>
          ) : rightTab === "changes" ? (
            <div className="studio-changes-panel">
              <div className="studio-changes-head">
                <span>
                  <GitCompareArrows size={11} /> {t("Changes")}
                </span>
                <button onClick={() => void refreshChangeReport()} disabled={changeReportBusy}>
                  {changeReportBusy ? <Loader2 size={11} className="spin" /> : <RefreshCw size={11} />}
                  {t("Refresh")}
                </button>
              </div>
              {changeReportBusy ? (
                <div className="source-loading">
                  <Loader2 size={13} className="spin" /> {t("Building change report…")}
                </div>
              ) : changeReportError ? (
                <div className="source-error">
                  <AlertTriangle size={13} /> {changeReportError}
                </div>
              ) : !agentChangeReport ? (
                <div className="studio-preview-empty">
                  <GitCompareArrows size={18} />
                  <span>{t("Edit a file with the agent to see changed files, symbols, impact and diff here.")}</span>
                </div>
              ) : (
                <>
                  <div className="studio-change-summary">
                    <span>
                      <b>{agentChangeReport.summary.changedFiles}</b> {t("files")}
                    </span>
                    <span>
                      <b>{agentChangeReport.summary.changedSymbols}</b> {t("symbols")}
                    </span>
                    <span>
                      <b>{agentChangeReport.impact.routes.length}</b> {t("routes")}
                    </span>
                    <span>
                      <b>{agentChangeReport.impact.tests.length}</b> {t("tests")}
                    </span>
                    <span>
                      <b>{agentChangeReport.summary.impactNodes}</b> {t("impacted nodes")}
                    </span>
                  </div>
                  <div className="studio-change-body">
                    <div className="studio-change-files">
                      {agentChangeReport.files.map((file) => (
                        <button
                          key={file.path}
                          className={selectedChange?.path === file.path ? "is-active" : ""}
                          onClick={() => setSelectedChangePath(file.path)}
                          title={file.path}
                        >
                          <span>{file.path.split("/").pop()}</span>
                          <small>
                            {file.status}
                            {file.additions !== undefined || file.deletions !== undefined
                              ? ` · +${file.additions ?? 0}/-${file.deletions ?? 0}`
                              : ""}
                          </small>
                        </button>
                      ))}
                    </div>
                    <div className="studio-change-detail">
                      {selectedChange ? (
                        <div className="studio-change-detail-head">
                          <code>{selectedChange.path}</code>
                          <button onClick={() => void openFile(selectedChange.path)}>
                            <FileCode2 size={11} /> {t("Open file")}
                          </button>
                          <button
                            onClick={() => void undoChange(selectedChange.path)}
                            disabled={undoBusy}
                            title={t("Restore the latest editor backup for this file.")}
                          >
                            {undoBusy ? <Loader2 size={11} className="spin" /> : <Undo2 size={11} />}
                            {t("Undo")}
                          </button>
                        </div>
                      ) : null}
                      {selectedStructural ? (
                        <div className="studio-structural-list">
                          {selectedStructural.addedSymbols.length > 0 ? (
                            <div className="is-added">
                              + {selectedStructural.addedSymbols.join(", ")}
                            </div>
                          ) : null}
                          {selectedStructural.removedSymbols.length > 0 ? (
                            <div className="is-removed">
                              − {selectedStructural.removedSymbols.join(", ")}
                            </div>
                          ) : null}
                          {selectedStructural.changedSymbols.length > 0 ? (
                            <div className="is-changed">
                              ~ {selectedStructural.changedSymbols.join(", ")}
                            </div>
                          ) : null}
                          {selectedStructural.addedEdges + selectedStructural.removedEdges > 0 ? (
                            <div className="is-edges">
                              {t("Edges")} +{selectedStructural.addedEdges}/-
                              {selectedStructural.removedEdges}
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                      {selectedChange?.affectedNodes && selectedChange.affectedNodes.length > 0 ? (
                        <div className="studio-change-impact">
                          <strong>{t("Affected")}</strong>
                          <span>
                            {selectedChange.affectedNodes
                              .slice(0, 8)
                              .map((node) => node.label)
                              .join(", ")}
                          </span>
                        </div>
                      ) : null}
                      {selectedChange ? (
                        agentChangeReport.git.available ? (
                          <GitDiffView
                            analysisId={analysis.id}
                            filePath={selectedChange.path}
                            base={agentChangeReport.git.analysisHead ?? analysis.git?.head}
                          />
                        ) : (
                          <div className="studio-change-nogit">
                            {t(
                              "This project is not a Git repository; the structural change summary above is the available diff.",
                            )}
                          </div>
                        )
                      ) : null}
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : rightTab === "assets" ? (
            <ContentInventoryPanel
              analysisId={analysis.id}
              onOpenFile={(filePath, line) => void openFileAt(filePath, line)}
            />
          ) : rightTab === "live" ? (
            <div className="studio-live-test">
              <div className="studio-live-test-head">
                <span>
                  <Monitor size={11} /> {t("Live test")}
                </span>
                <button
                  className={`studio-live-toggle ${liveBrowser ? "is-on" : ""}`}
                  onClick={() => {
                    setLiveBrowser((value) => {
                      const next = !value;
                      setLiveArmed(false);
                      setLiveFrameReady(false);
                      return next;
                    });
                  }}
                  title={t("Only controls whether test frames are shown here. Tools run regardless.")}
                >
                  <Eye size={10} /> {t("Live view")}
                </button>
              </div>
              <div className="studio-live-test-stage">
                {liveBrowser && liveArmed ? (
                  <img
                    key={liveFrameKey}
                    src={`/api/projects/${analysis.id}/live-browser?run=${liveFrameKey}`}
                    alt={t("Live test browser")}
                    onLoad={() => setLiveFrameReady(true)}
                    onError={() => setLiveFrameReady(false)}
                  />
                ) : null}
                {!liveFrameReady ? (
                  <div className="studio-live-test-empty">
                    <Monitor size={20} />
                    <strong>{t("Waiting for the test browser…")}</strong>
                    <span>
                      {!liveBrowser
                        ? t("Turn on Live browser in the composer to stream tests here.")
                        : liveArmed
                          ? t("Start a test or browser check; the page will appear here.")
                          : t("Start a test or browser check; the page will appear here.")}
                    </span>
                  </div>
                ) : null}
              </div>
            </div>
          ) : rightTab === "checkpoints" ? (
            <div className="studio-checkpoints-panel">
              <div className="studio-checkpoints-head">
                <span>
                  <History size={11} /> {t("Checkpoints")}
                </span>
                <button onClick={() => void refreshCheckpoints()} disabled={checkpointsBusy}>
                  {checkpointsBusy ? <Loader2 size={11} className="spin" /> : <RefreshCw size={11} />}{" "}
                  {t("Refresh")}
                </button>
              </div>
              {checkpointMessage ? (
                <div className="studio-banner success">
                  <CheckCircle2 size={12} /> {checkpointMessage}
                </div>
              ) : null}
              {checkpointError ? (
                <div className="studio-banner error">
                  <AlertTriangle size={12} /> {checkpointError}
                </div>
              ) : null}
              {checkpointsBusy && !checkpoints ? (
                <div className="studio-checkpoint-empty">
                  <Loader2 size={16} className="spin" />
                  <span>{t("Loading checkpoints…")}</span>
                </div>
              ) : checkpoints && checkpoints.length > 0 ? (
                <div className="studio-checkpoint-list">
                  {checkpoints.map((checkpoint) => (
                    <div className="studio-checkpoint" key={checkpoint.id}>
                      <div className="studio-checkpoint-main">
                        <strong>{checkpoint.goal || t("Agent run")}</strong>
                        <small>
                          {new Date(checkpoint.updatedAt).toLocaleString()} ·{" "}
                          {checkpoint.files.length} {t("files")} · {checkpoint.status}
                        </small>
                      </div>
                      <button
                        className="primary-button"
                        onClick={() => void restoreAgentCheckpoint(checkpoint)}
                        disabled={checkpointRestoreBusy !== null}
                      >
                        {checkpointRestoreBusy === checkpoint.id ? (
                          <Loader2 size={11} className="spin" />
                        ) : (
                          <Undo2 size={11} />
                        )}{" "}
                        {t("Restore")}
                      </button>
                      <details className="studio-checkpoint-files">
                        <summary>{t("Files")}</summary>
                        {checkpoint.files.map((file) => (
                          <code key={file.path}>
                            {file.existed ? "" : "+ "}
                            {file.path}
                          </code>
                        ))}
                      </details>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="studio-checkpoint-empty">
                  <History size={18} />
                  <strong>{t("No checkpoints yet")}</strong>
                  <span>
                    {t(
                      "Every agent run that changes files appears here. Restore it to return the project to its pre-run state.",
                    )}
                  </span>
                </div>
              )}
            </div>
          ) : rightTab === "details" ? (
          <div className="studio-project-panel">
            <div className="studio-project-block">
              <span>{t("Project root")}</span>
              <strong>{analysis.projectName}</strong>
              <small>{analysis.rootPath}</small>
            </div>
            <div className="studio-project-block">
              <span>{t("Project rules")}</span>
              <strong>
                {projectRuleFiles.length > 0
                  ? projectRuleFiles.join(", ")
                  : t("No AGENTS.md")}
              </strong>
              <small>
                {projectRuleFiles.length > 0
                  ? t("Loaded into agent and chat prompts.")
                  : t("Add AGENTS.md to the project root to give the agent rules.")}
              </small>
              <button className="studio-rescan" onClick={() => void editProjectRules()}>
                <FileCode2 size={12} />{" "}
                {projectRuleFiles.length > 0 ? t("Edit AGENTS.md") : t("Create AGENTS.md")}
              </button>
            </div>
            <div className="studio-project-stats">
              <span><strong>{analysis.stats.files}</strong> {t("files")}</span>
              <span><strong>{analysis.stats.symbols}</strong> {t("symbols")}</span>
              <span><strong>{analysis.stats.functions}</strong> {t("functions")}</span>
              <span><strong>{analysis.stats.routes}</strong> {t("routes")}</span>
            </div>
            <div className="studio-inventory-grid">
              <span><strong>{inventory.html}</strong> HTML</span>
              <span><strong>{inventory.js}</strong> JS/TS</span>
              <span><strong>{inventory.css}</strong> CSS</span>
              <span><strong>{inventory.php}</strong> PHP</span>
              <span><strong>{inventory.python}</strong> Python</span>
              <span><strong>{inventory.other}</strong> {t("other")}</span>
            </div>
            {analysis.frameworks && analysis.frameworks.length > 0 ? (
              <div className="studio-project-block">
                <span>{t("Frameworks")}</span>
                <div className="ai-chips">
                  {analysis.frameworks.map((framework) => (
                    <code key={framework} className="framework-chip">{framework}</code>
                  ))}
                </div>
              </div>
            ) : null}
            {analysis.tooling ? (
              <>
                <div className="studio-project-block">
                  <span>{t("Ecosystems")}</span>
                  <strong>{analysis.tooling.ecosystems.join(", ") || t("none detected")}</strong>
                  <small>{analysis.tooling.packageManagers.join(", ") || "—"}</small>
                </div>
                <div className="studio-project-block">
                  <span>{t("Tooling")}</span>
                  <strong>{analysis.tooling.testFramework ?? t("No test framework detected")}</strong>
                  <small>{analysis.tooling.testCommands.join(" · ") || t("No test command detected")}</small>
                </div>
                {(analysis.tooling.typecheckCommands ?? []).length > 0 ? (
                  <div className="studio-project-block">
                    <span>{t("Typecheck commands")}</span>
                    <small>{(analysis.tooling.typecheckCommands ?? []).join(" · ")}</small>
                  </div>
                ) : null}
                {analysis.tooling.buildCommands.length > 0 ? (
                  <div className="studio-project-block">
                    <span>{t("Build commands")}</span>
                    <small>{analysis.tooling.buildCommands.join(" · ")}</small>
                  </div>
                ) : null}
                {analysis.tooling.lintCommands.length + analysis.tooling.formatCommands.length > 0 ? (
                  <div className="studio-project-block">
                    <span>{t("Lint & format")}</span>
                    <small>
                      {[...analysis.tooling.lintCommands, ...analysis.tooling.formatCommands].join(" · ")}
                    </small>
                  </div>
                ) : null}
                {analysis.tooling.manifests.length > 0 ? (
                  <div className="studio-project-block">
                    <span>{t("Manifests")}</span>
                    <small>{analysis.tooling.manifests.join(", ")}</small>
                  </div>
                ) : null}
              </>
            ) : null}
            <div className="studio-project-block">
              <span>{t("Search index")}</span>
              <strong>
                {indexStatus?.building
                  ? t("Building…")
                  : indexStatus?.ready
                    ? t("{count} documents", { count: indexStatus.documents })
                    : t("Not indexed")}
              </strong>
              <small>
                {indexStatus?.updatedAt
                  ? `${new Date(indexStatus.updatedAt).toLocaleString()}${
                      indexStatus.stale ? ` · ${t("stale")}` : indexStatus.partial ? ` · ${t("partial")}` : ""
                    }`
                  : t("Build the index for faster local search.")}
              </small>
            </div>
            <div className="studio-project-block">
              <span>{t("Git")}</span>
              <strong>{analysis.git?.branch ?? t("no Git")}</strong>
              <small>{analysis.git?.headSubject ?? ""}</small>
            </div>
            <div className="studio-project-block">
              <span>{t("Tests")}</span>
              <strong>{testDiscovery?.framework ?? t("No test framework detected")}</strong>
              <small>{t("{count} test files", { count: testDiscovery?.testFileCount ?? 0 })}</small>
            </div>
            <button
              className="studio-rescan"
              disabled={!active || summaryBusy}
              onClick={() => void summarizeFullProject()}
            >
              <Sparkles size={12} /> {t("Full project summary")}
            </button>
            <button
              className="studio-rescan"
              disabled={!active}
              onClick={() =>
                void askProject(t("Explain this project using the analyzed graph and key files."))
              }
            >
              <BrainCircuit size={12} /> {t("Explain this project")}
            </button>
            <button className="studio-rescan" onClick={onRescan}>
              <RefreshCw size={12} /> {t("Rescan project analysis")}
            </button>
            <div className="studio-warning">
              <AlertTriangle size={13} />
              <span>
                {t(
                  "Code Studio writes to disk. Every save creates a local backup under ~/.codebase-intelligence-explorer/editor-backups.",
                )}
              </span>
            </div>
          </div>
          ) : rightTab === "tools" ? (
          <div className="studio-side-tools">
            <div className="studio-side-chat-head">
              <strong>{t("Project tools")}</strong>
              <button
                onClick={() => {
                  setProjectToolsBusy(true);
                  void api
                    .projectTools(analysis.id)
                    .then(setProjectTools)
                    .catch(() => undefined)
                    .finally(() => setProjectToolsBusy(false));
                }}
                disabled={projectToolsBusy}
                title={t("Refresh")}
              >
                {projectToolsBusy ? <Loader2 size={10} className="spin" /> : <RefreshCw size={10} />}
              </button>
            </div>
            {projectTools && projectTools.tools.length > 0 ? (
              <div className="studio-side-tool-list">
                {projectTools.tools.map((tool) => (
                  <div key={tool.name} className="studio-side-tool">
                    <strong>{tool.name}</strong>
                    <p>{tool.description}</p>
                    <code>{tool.command}</code>
                    <small>
                      {tool.tags.join(" · ")}
                      {tool.lastRunAt ? ` · ${new Date(tool.lastRunAt).toLocaleString()}` : ""}
                    </small>
                  </div>
                ))}
              </div>
            ) : (
              <p className="studio-side-tool-empty">
                {t(
                  "No tools yet. Ask the agent to create one; it will be saved under .cie/agent/tools and can be run with run_project_tool.",
                )}
              </p>
            )}
          </div>
          ) : rightTab === "system" ? (
            <SystemMonitor />
          ) : rightTab === "preview" ? (
            <div className="studio-right-preview">
              <div className="studio-preview-head">
                <span className="studio-preview-title">
                  <Eye size={11} /> {t("Preview")}
                </span>
                {livePreviewUrls.length > 0 ? (
                  <div className="studio-live-preview-tabs">
                    {livePreviewUrls.map((url) => (
                      <button
                        key={url}
                        className={livePreviewUrl === url ? "is-active" : ""}
                        onClick={() => setLivePreviewUrl(url)}
                        title={url}
                      >
                        <Server size={9} /> {url.replace(/^https?:\/\//, "")}
                      </button>
                    ))}
                    {livePreviewUrl ? (
                      <button onClick={() => setLivePreviewUrl("")} title={t("Static preview")}>
                        {t("Static")}
                      </button>
                    ) : null}
                  </div>
                ) : null}
                <button
                  className="icon-button subtle"
                  onClick={() => setPreviewKey((value) => value + 1)}
                  title={t("Refresh preview")}
                >
                  <RefreshCw size={11} />
                </button>
              </div>
              {livePreviewUrl ? (
                <iframe
                  key={`${livePreviewUrl}-${previewKey}`}
                  className="studio-preview-frame"
                  src={`${livePreviewUrl}${livePreviewUrl.includes("?") ? "&" : "?"}v=${previewKey}`}
                  title={t("Live dev server preview")}
                  sandbox="allow-scripts allow-forms allow-same-origin allow-popups allow-modals"
                />
              ) : activeFile && /\.pdf$/i.test(activeFile) ? (
                <iframe
                  key={`${activeFile}-${previewKey}`}
                  className="studio-preview-frame studio-pdf-preview"
                  src={`/api/projects/${analysis.id}/preview/${activeFile
                    .split("/")
                    .map(encodeURIComponent)
                    .join("/")}`}
                  title={t("PDF preview")}
                />
              ) : activeFile && /\.(?:md|mdx)$/i.test(activeFile) ? (
                <div className="studio-markdown-preview">
                  <MarkdownText
                    value={activeContent}
                    files={projectFilePaths}
                    onOpenFile={(path, line) => void openFileAt(path, line)}
                  />
                </div>
              ) : activeFile && /\.(?:json|jsonc|json5)$/i.test(activeFile) ? (
                <JsonPreview value={activeContent} />
              ) : activeFile && isImagePreviewPath(activeFile) ? (
                <div className="studio-image-preview">
                  <img
                    src={`/api/projects/${analysis.id}/preview/${activeFile
                      .split("/")
                      .map(encodeURIComponent)
                      .join("/")}`}
                    alt={activeFile}
                  />
                  <small>{activeFile}</small>
                </div>
              ) : htmlFiles.length > 0 && effectivePreviewPath ? (
                <>
                  <select
                    className="studio-preview-select"
                    value={effectivePreviewPath}
                    onChange={(event) => setPreviewPath(event.target.value)}
                  >
                    {htmlFiles.slice(0, 200).map((file) => (
                      <option key={file} value={file}>
                        {file}
                      </option>
                    ))}
                  </select>
                  <iframe
                    key={`${effectivePreviewPath}-${previewKey}`}
                    className="studio-preview-frame"
                    src={`/api/projects/${analysis.id}/preview/${effectivePreviewPath
                      .split("/")
                      .map(encodeURIComponent)
                      .join("/")}?v=${previewKey}`}
                    title={t("Web preview")}
                    sandbox="allow-scripts allow-forms allow-same-origin allow-popups"
                  />
                </>
              ) : activeFile ? (
                <div className="studio-file-preview">
                  <div className="studio-file-preview-head">
                    <span>{activeFile}</span>
                    <small>{t("{count} lines", { count: activeContent.split("\n").length })}</small>
                  </div>
                  <pre>{activeContent}</pre>
                </div>
              ) : (
                <div className="studio-preview-empty">
                  <FileCode2 size={18} />
                  <span>
                    {htmlFiles.length === 0
                      ? t("No HTML page was found for a web preview.")
                      : t("Open a file to preview its contents.")}
                  </span>
                </div>
              )}
              <button
                className="studio-preview-fullscreen-button"
                onClick={() => setPreviewFullscreen((value) => !value)}
                title={previewFullscreen ? t("Exit full screen") : t("Full screen preview")}
                aria-label={previewFullscreen ? t("Exit full screen") : t("Full screen preview")}
              >
                {previewFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              </button>
            </div>
          ) : activeFile ? (
            <div className="studio-right-editor">
<div className="studio-editor">
          {activeFile ? (
            <>
              <div className="studio-editor-meta">
                <span>{activeFile}</span>
                <span>
                  {activeLanguage || t("text")} · {t("line count", { count: activeContent.split("\n").length })}
                </span>
              </div>
              <div className="studio-editor-scroll">
                <CodeMirror
                  value={activeContent}
                  height="100%"
                  theme={lightEditor ? "light" : oneDark}
                  extensions={[languageExtension(activeFile), lspExtensions, lspLens]}
                  onCreateEditor={(view) => {
                    editorViewRef.current = view;
                  }}
                  onChange={(value) =>
                    setContents((current) => ({ ...current, [activeFile]: value }))
                  }
                  basicSetup={{
                    lineNumbers: true,
                    foldGutter: true,
                    highlightActiveLine: true,
                    bracketMatching: true,
                    autocompletion: true,
                  }}
                />
              </div>
            </>
          ) : (
            <div className="studio-editor-empty">
              <Code2 size={24} />
              <span>{t("Select a file from the project tree to start editing.")}</span>
            </div>
          )}
          {fileLoading ? (
            <div className="studio-file-loading">
              <Loader2 size={14} className="spin" /> {t("Opening file…")}
            </div>
          ) : null}
        </div>
            </div>
          ) : (
            <div className="studio-editor-empty">
              <Code2 size={24} />
              <span>{t("Select a file from the project tree to start editing.")}</span>
            </div>
          )}
          {fileLoading ? (
            <div className="studio-file-loading">
              <Loader2 size={14} className="spin" /> {t("Opening file…")}
            </div>
          ) : null}
        </div>
      </section>
      <div
        className="studio-resize-handle is-left"
        onPointerDown={(event) => startResize("left", event)}
        title={t("Drag to resize project panel")}
      >
        <GripVertical size={12} />
      </div>
      <div
        className="studio-resize-handle is-right"
        onPointerDown={(event) => startResize("right", event)}
        title={t("Drag to resize preview panel")}
      >
        <GripVertical size={12} />
      </div>
      <QuickOpen
        key={`quick-${quickOpen ?? "closed"}-${quickOpenNonce}`}
        open={quickOpen}
        files={projectFilePaths}
        commands={studioCommands}
        locations={referenceLocations}
        onClose={() => setQuickOpen(null)}
        onOpenFile={(filePath, line, character) => {
          void openFileAt(filePath, line, character);
        }}
        onSearch={quickSearch}
      />
      {newFileOpen ? (
        <div
          className="modal-backdrop"
          onMouseDown={() => {
            if (!newFileBusy) setNewFileOpen(false);
          }}
        >
          <div className="file-action-modal" onMouseDown={(event) => event.stopPropagation()}>
            <h3>{t("New file")}</h3>
            <label>{t("Template")}</label>
            <select
              value={newFileTemplate}
              onChange={(event) => {
                const template = FILE_TEMPLATES.find((item) => item.id === event.target.value);
                setNewFileTemplate(event.target.value);
                if (template?.path) setNewFileDraft(template.path);
              }}
            >
              {FILE_TEMPLATES.map((template) => (
                <option key={template.id} value={template.id}>
                  {t(template.label)}
                </option>
              ))}
            </select>
            <label>{t("Project-relative path")}</label>
            <input
              value={newFileDraft}
              onChange={(event) => setNewFileDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void createNewFile();
              }}
              placeholder={t("src/example.rs")}
              spellCheck={false}
              autoFocus
            />
            <small>
              {t("Folders are created automatically. Syntax highlighting follows the file extension.")}
            </small>
            {newFileTemplate === "env" ? (
              <small className="file-action-warning">
                {t("Real .env and key files are blocked. This creates a safe env.example template instead.")}
              </small>
            ) : null}
            <div className="file-action-actions">
              <button
                className="ghost-button"
                onClick={() => setNewFileOpen(false)}
                disabled={newFileBusy}
              >
                {t("Cancel")}
              </button>
              <button
                className="primary-button"
                onClick={() => void createNewFile()}
                disabled={newFileBusy || !newFileDraft.trim()}
              >
                {newFileBusy ? <Loader2 size={12} className="spin" /> : <Plus size={12} />}
                {t("Create file")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {fileAction ? (
        <div
          className="modal-backdrop"
          onMouseDown={() => {
            if (!fileActionBusy) setFileAction(null);
          }}
        >
          <div className="file-action-modal" onMouseDown={(event) => event.stopPropagation()}>
            <h3>{fileAction.type === "rename" ? t("Rename or move") : t("Delete file")}</h3>
            <code>{fileAction.path}</code>
            {fileAction.type === "rename" ? (
              <>
                <label>{t("New project-relative path")}</label>
                <input
                  value={renameDraft}
                  onChange={(event) => setRenameDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") void applyRename();
                  }}
                  spellCheck={false}
                  autoFocus
                />
                <small>
                  {t("Parent folders are created automatically. The old path is moved, not copied.")}
                </small>
              </>
            ) : (
              <p>{t("This removes the file from disk. This action cannot be undone.")}</p>
            )}
            <div className="file-action-actions">
              <button className="ghost-button" onClick={() => setFileAction(null)} disabled={fileActionBusy}>
                {t("Cancel")}
              </button>
              <button
                className={fileAction.type === "delete" ? "primary-button is-danger" : "primary-button"}
                onClick={() =>
                  fileAction.type === "rename" ? void applyRename() : void applyDelete()
                }
                disabled={fileActionBusy}
              >
                {fileActionBusy ? (
                  <Loader2 size={12} className="spin" />
                ) : fileAction.type === "rename" ? (
                  <Pencil size={12} />
                ) : (
                  <Trash2 size={12} />
                )}
                {fileAction.type === "rename" ? t("Rename / move") : t("Delete")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {indexSearchOpen ? (
        <div className="modal-backdrop" onMouseDown={() => setIndexSearchOpen(false)}>
          <div className="index-search-modal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="index-search-head">
              <div>
                <span>{t("Project index")}</span>
                <strong>{t("Search file contents, symbols and past answers")}</strong>
              </div>
              <button className="icon-button" onClick={() => setIndexSearchOpen(false)} aria-label={t("Close")}>
                <X size={15} />
              </button>
            </div>
            <div className="index-search-row">
              <Search size={13} />
              <input
                value={indexQuery}
                onChange={(event) => setIndexQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void runIndexSearch();
                }}
                placeholder={t("Search the project…")}
                autoFocus
                spellCheck={false}
              />
              <button onClick={() => void runIndexSearch()} disabled={indexSearchBusy || !indexQuery.trim()}>
                {indexSearchBusy ? <Loader2 size={12} className="spin" /> : <Search size={12} />}
                {t("Search")}
              </button>
            </div>
            {!indexStatus?.ready ? (
              <div className="index-search-empty">
                {t("The index is not ready. Build it from the header, then search instantly.")}
              </div>
            ) : indexResults.length === 0 ? (
              <div className="index-search-empty">{t("No index results yet.")}</div>
            ) : (
              <div className="index-search-results">
                {indexResults.map((hit) => (
                  <button
                    key={hit.id}
                    className="index-search-result"
                    onClick={() => {
                      if (hit.path) {
                        void openFile(hit.path);
                        setIndexSearchOpen(false);
                      }
                    }}
                    disabled={!hit.path}
                  >
                    <span className={`index-hit-kind is-${hit.kind}`}>{hit.kind}</span>
                    <span className="index-hit-main">
                      <strong>{hit.title}</strong>
                      {hit.path ? (
                        <small>
                          {hit.path}
                          {hit.line ? `:${hit.line}` : ""}
                        </small>
                      ) : null}
                      {hit.snippet || hit.answer ? (
                        <em>{(hit.snippet || hit.answer || "").slice(0, 220)}</em>
                      ) : null}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
      <LibraryPicker
        open={libraryOpen}
        projectId={analysis.id}
        mode="copy"
        onClose={() => setLibraryOpen(false)}
        onCopied={(path) => {
          setLibraryOpen(false);
          setMessage(t("Copied {path} into the project.", { path }));
          void openFile(path);
        }}
      />
      <AiReviewDialog
        open={reviewOpen}
        projectId={analysis.id}
        changeReport={agentChangeReport}
        settings={aiSettings}
        onClose={() => setReviewOpen(false)}
        onOpenSettings={() => openSettings("models")}
        onOpenFile={(path) => void openFile(path)}
      />
      <AgentPermissionDialog
        request={permissionRequest}
        busy={permissionBusy}
        onDecide={(decision) => void decidePermission(decision)}
      />
    </div>
  );
}
