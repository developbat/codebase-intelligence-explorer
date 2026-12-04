export type AgentProfileId =
  | "auto"
  | "frontend"
  | "backend"
  | "fullstack"
  | "security"
  | "reviewer"
  | "testing"
  | "game";

export interface AgentProfileDefinition {
  id: AgentProfileId;
  label: string;
  description: string;
  /** Built-in skill slugs loaded before the task instruction. */
  skills: string[];
}

export const AGENT_PROFILES: AgentProfileDefinition[] = [
  {
    id: "auto",
    label: "Auto",
    description: "Detect the stack and task type, then load matching skills.",
    skills: [],
  },
  {
    id: "frontend",
    label: "Frontend",
    description: "UI, accessibility, browser behavior and frontend tests.",
    skills: ["accessibility-audit", "runtime-ui-debugging", "test-writer"],
  },
  {
    id: "backend",
    label: "Backend / API",
    description: "API contracts, security, safe edits and tests.",
    skills: ["security-audit", "test-writer", "safe-change"],
  },
  {
    id: "fullstack",
    label: "Fullstack / Portal",
    description: "Requirements, end-to-end wiring and review.",
    skills: ["requirements-first", "code-review", "test-writer"],
  },
  {
    id: "security",
    label: "Security",
    description: "Threat-focused review and safe changes.",
    skills: ["security-audit", "safe-change", "code-review"],
  },
  {
    id: "reviewer",
    label: "Reviewer",
    description: "Read-only diff and regression review.",
    skills: ["code-review", "security-audit"],
  },
  {
    id: "testing",
    label: "Test writer",
    description: "Behavior coverage and reproducible checks.",
    skills: ["test-writer", "code-review"],
  },
  {
    id: "game",
    label: "Game / Canvas",
    description: "Canvas behavior, input loops and game checks.",
    skills: ["canvas-game-verification", "runtime-ui-debugging"],
  },
];

export function agentProfileById(id: string | undefined): AgentProfileDefinition {
  return AGENT_PROFILES.find((profile) => profile.id === id) ?? AGENT_PROFILES[0];
}

/**
 * Pick the default specialist profile from project shape and request words.
 * The user can still override it explicitly.
 */
export function detectAgentProfile(input: {
  frameworks?: string[];
  files?: string[];
  instruction?: string;
}): AgentProfileId {
  const text = `${input.instruction ?? ""}`.toLowerCase();
  const frameworks = (input.frameworks ?? []).join(" ").toLowerCase();
  const files = (input.files ?? []).join(" ").toLowerCase();

  if (/\b(security|vulnerab|xss|csrf|injection|auth|secret|permission)\b/.test(text)) {
    return "security";
  }
  if (/\b(review|diff|regression|code review)\b/.test(text)) {
    return "reviewer";
  }
  if (/\b(test|spec|coverage|assert|e2e)\b/.test(text)) {
    return "testing";
  }
  if (/\b(game|phaser|three|canvas|sprite|godot|unity)\b/.test(text) || /phaser|three|godot/.test(frameworks) || /game|canvas/.test(files)) {
    return "game";
  }
  const frontend = /react|vue|svelte|next|nuxt|vite|tailwind|html|css/.test(frameworks) ||
    /\.(tsx|jsx|css|scss|html)$/i.test(files);
  const backend = /express|fastapi|flask|django|laravel|php|node|nestjs/.test(frameworks) ||
    /\.(py|php|go|java|rs|rb)$/i.test(files);
  if (frontend && backend) return "fullstack";
  if (frontend) return "frontend";
  if (backend) return "backend";
  return "fullstack";
}

export function profileSkills(
  profileId: string | undefined,
  input: { frameworks?: string[]; files?: string[]; instruction?: string },
): { id: AgentProfileId; skills: string[] } {
  const known = AGENT_PROFILES.some((profile) => profile.id === profileId);
  const id =
    !profileId || profileId === "auto" || !known
      ? detectAgentProfile(input)
      : (profileId as AgentProfileId);
  return { id, skills: agentProfileById(id).skills };
}
