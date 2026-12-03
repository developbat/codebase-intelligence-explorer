import type { AiCommandCategory } from "../../../shared/ai";

const DESTRUCTIVE = [
  /\bsudo\b/i,
  /\brm\s+-[a-z]*r[a-z]*f?/i,
  /\brm\s+-[a-z]*f[a-z]*r/i,
  /\bmkfs\b/i,
  /\bdd\s+if=/i,
  /\bshutdown\b|\breboot\b|\bhalt\b/i,
  /\b(?:p?kill|killall)\b/i,
  /\bgit\s+reset\s+--hard\b/i,
  /\bgit\s+clean\s+-[a-z]*f/i,
  /\bchmod\s+777\b/i,
  />\s*\/dev\//i,
  /\bdiskutil\s+erase\b/i,
];

const INSTALL = [
  /\b(?:npm|pnpm|yarn)\s+(?:install|i|ci|add)\b/i,
  /\bcomposer\s+(?:install|require|update)\b/i,
  /\b(?:pip3?|python3?\s+-m\s+pip)\s+install\b/i,
  /\bbrew\s+install\b/i,
  /\bapt(?:-get)?\s+install\b/i,
  /\b(?:choco|winget)\s+install\b/i,
  /\bcargo\s+install\b/i,
  /\bgem\s+install\b/i,
  /\bgo\s+install\b/i,
];

const NETWORK = [
  /\b(?:curl|wget)\b/i,
  /\bgit\s+(?:clone|pull|push|fetch|remote)\b/i,
  /\b(?:ssh|scp|rsync)\b/i,
  /\b(?:npx|bunx)\b/i,
];

const GIT = [/\bgit\b/i];

const BUILD = [
  /\b(?:npm|pnpm|yarn)\s+(?:test|run|exec|build|lint|typecheck|format)\b/i,
  /\b(?:vitest|jest|mocha|playwright|cypress)\b/i,
  /\b(?:tsc|eslint|prettier|biome)\b/i,
  /\b(?:pytest|ruff|mypy|black)\b/i,
  /\bpython3?\s+-m\s+(?:pytest|unittest|ruff|mypy)\b/i,
  /\bphp\s+artisan\s+(?:test|migrate|serve)\b/i,
  /\bcomposer\s+(?:test|dump-autoload)\b/i,
  /\bcargo\s+(?:build|test|check|clippy|run)\b/i,
  /\bgo\s+(?:build|test|vet|run)\b/i,
  /\b(?:make|mvn|gradle|dotnet)\b/i,
];

const READ = [
  /^\s*(?:ls|cat|head|tail|grep|rg|find|pwd|echo|which|where|wc|stat|du|df|file|tree)\b/i,
  /\b(?:node|php|python3?|npm|pnpm|yarn|composer|git|docker|go|cargo)\s+--?version\b/i,
  /\bgit\s+(?:status|diff|log|show|branch|blame)\b/i,
  /\bsed\s+-n\b/i,
];

export function classifyAgentCommand(command: string): AiCommandCategory {
  const text = command.trim();
  if (!text) return "other";
  if (DESTRUCTIVE.some((pattern) => pattern.test(text))) return "destructive";
  if (INSTALL.some((pattern) => pattern.test(text))) return "install";
  if (NETWORK.some((pattern) => pattern.test(text))) return "network";
  if (BUILD.some((pattern) => pattern.test(text))) return "build";
  if (READ.some((pattern) => pattern.test(text))) return "read";
  if (GIT.some((pattern) => pattern.test(text))) return "git";
  return "other";
}
