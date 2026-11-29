export type IntentKind = "edit" | "question" | "run" | "scaffold" | "analyze";
export type IntentScope = "trivial" | "small" | "medium" | "large";
export type IntentMode = "single" | "loop";
export type IntentVerification = "none" | "browser" | "test" | "build";
/** How much project context the request actually needs. */
export type IntentContext = "none" | "focused" | "project";
/** How much earlier conversation the request actually needs. */
export type IntentHistory = "none" | "recent" | "extended";
/** Entity kinds that have a deterministic project inventory extractor. */
export type IntentInventoryKind =
  | "color"
  | "input"
  | "button"
  | "link"
  | "function"
  | "class"
  | "component"
  | "env"
  | "todo"
  | "route"
  | "import"
  | "selector"
  | "asset"
  | "markdown"
  | "document"
  | "file"
  | "text";
export type IntentInventoryMode = "list" | "count" | "audit";
export interface IntentInventory {
  kind: IntentInventoryKind;
  mode: IntentInventoryMode;
  /** Optional project-relative files/directories to scan. */
  scope?: string[];
}
/** Optional tool families for the executor; core read/search tools are always included. */
export type AgentToolGroup =
  | "core"
  | "edit"
  | "command"
  | "document"
  | "web"
  | "git"
  | "browser"
  | "skills"
  | "media"
  | "mobile"
  | "notes"
  | "tools"
  | "verify";

export interface IntentOption {
  id: string;
  label: string;
  /** Text appended to the original instruction when the user picks this option. */
  instructionSuffix: string;
  /** When set, the UI should switch to this project and rerun the original request. */
  projectId?: string;
  projectName?: string;
}

export type IntentBehaviorAction =
  | "create"
  | "update"
  | "remove"
  | "move"
  | "verify"
  | "run"
  | "document"
  | "other";

export type IntentBehaviorSurface =
  | "ui"
  | "api"
  | "data"
  | "config"
  | "docs"
  | "game"
  | "other";

/**
 * Language-independent proof a task must produce. The planner and intent
 * analyst select these semantically; text regexes remain legacy fallbacks only.
 */
export type IntentEvidenceKind =
  | "style"
  | "geometry"
  | "spawn-placement"
  | "removal"
  | "random-start"
  | "interaction"
  | "inventory";

export interface IntentBehavior {
  id: string;
  action: IntentBehaviorAction;
  surface: IntentBehaviorSurface;
  target: string;
  details: string;
  acceptance: string;
  /** Concrete evidence this behavior requires on the real app. */
  evidence?: IntentEvidenceKind[];
}

/** Language-independent preserve constraints extracted by the intent analyst. */
export interface IntentPreserve {
  /** Project-relative files that must not be edited. */
  files?: string[];
  /** Game/business rules must stay unchanged. */
  rules?: boolean;
  /** Board/grid size, placement or layout must stay unchanged. */
  layout?: boolean;
}

export interface IntentAmbiguity {
  id: string;
  question: string;
  impact: "low" | "high";
  options: IntentOption[];
}

export interface IntentAnalysis {
  kind: IntentKind;
  /** Semantic classification against existing work records, independent of wording. */
  workQuery?: "planned" | "recent" | "none";
  understanding: string;
  language: string;
  needsClarification: boolean;
  question?: string;
  options?: IntentOption[];
  scope: IntentScope;
  mode: IntentMode;
  areas: string[];
  verification: IntentVerification;
  context: IntentContext;
  history: IntentHistory;
  toolGroups: AgentToolGroup[];
  /** Skill slugs the intent analyst selected for this run (0-3). */
  skills?: string[];
  /** Canonical, language-neutral restatement used by planning/execution. */
  normalizedRequest?: string;
  /** One entry per independent behavior the user asked for. */
  behaviors?: IntentBehavior[];
  /** Explicit user constraints (do not change X, only Y, preserve Z). */
  constraints?: string[];
  /** Structured preserve constraints; avoids language-specific keyword gates. */
  preserve?: IntentPreserve;
  /** Required preferences such as a cat theme; separate from domain rules. */
  extras?: string[];
  /** Product decisions that would change the outcome if guessed wrong. */
  ambiguities?: IntentAmbiguity[];
  /** Intent confidence from 0 to 1. */
  confidence?: number;
  approach: string;
  /**
   * A read-only complete inventory request. Present only when the user asks to
   * list/count/audit a specific entity kind; never for an edit that merely
   * mentions that kind (for example team colors in a styling change).
   */
  inventory?: IntentInventory;
  needsExhaustiveEvidence: boolean;
  assumptions: string[];
}

export interface ClarificationRequest {
  question: string;
  options: IntentOption[];
  original: string;
}

export const INTENT_KINDS: IntentKind[] = ["edit", "question", "run", "scaffold", "analyze"];
export const INTENT_INVENTORY_KINDS: IntentInventoryKind[] = [
  "color",
  "input",
  "button",
  "link",
  "function",
  "class",
  "component",
  "env",
  "todo",
  "route",
  "import",
  "selector",
  "asset",
  "markdown",
  "document",
  "file",
  "text",
];
export const INTENT_INVENTORY_MODES: IntentInventoryMode[] = ["list", "count", "audit"];
export const INTENT_SCOPES: IntentScope[] = ["trivial", "small", "medium", "large"];
export const INTENT_MODES: IntentMode[] = ["single", "loop"];
export const INTENT_VERIFICATIONS: IntentVerification[] = ["none", "browser", "test", "build"];
export const INTENT_CONTEXTS: IntentContext[] = ["none", "focused", "project"];
export const INTENT_HISTORIES: IntentHistory[] = ["none", "recent", "extended"];
export const AGENT_TOOL_GROUPS: AgentToolGroup[] = [
  "core",
  "edit",
  "command",
  "document",
  "web",
  "git",
  "browser",
  "skills",
  "media",
  "mobile",
  "notes",
  "tools",
  "verify",
];
