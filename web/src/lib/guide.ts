export interface GuideShortcut {
  keys: string[];
  label: string;
}

export interface GuideSectionDefinition {
  id: string;
  title: string;
  summary: string;
  points: string[];
  shortcuts?: GuideShortcut[];
}

/**
 * Guide content is written as English source strings and passed through the
 * i18n dictionary, so every locale can translate it and missing keys fall back.
 */
export const GUIDE_SECTIONS: GuideSectionDefinition[] = [
  {
    id: "first-run",
    title: "First run",
    summary: "From an empty window to a working project.",
    points: [
      "Open a folder or create a project from the welcome screen. AI Budy indexes the files and builds the project map.",
      "Start with the free model. Add a provider key later from Settings → Model providers.",
      "Pick a mode: Plan asks questions and designs steps; Build edits files and runs checks.",
      "Open Settings → Guide whenever you need a shortcut, a language server or a platform note.",
    ],
  },
  {
    id: "shortcuts",
    title: "Keyboard shortcuts",
    summary: "The commands used most often during normal work.",
    points: [
      "Quick open filters file names. Project search looks through indexed symbols and text.",
      "Definition and references work when a language server is installed for the file type.",
      "The command palette also exposes tests, formatting, saving and the problems panel.",
      "Escape closes quick open, the command palette and the search overlay.",
    ],
    shortcuts: [
      { keys: ["mod", "P"], label: "Quick open" },
      { keys: ["mod", "Shift", "P"], label: "Command palette" },
      { keys: ["mod", "Shift", "F"], label: "Search in project" },
      { keys: ["mod", "S"], label: "Save file" },
      { keys: ["F12"], label: "Go to definition" },
      { keys: ["mod", "Click"], label: "Jump to definition" },
      { keys: ["Shift", "F12"], label: "Find references" },
      { keys: ["Esc"], label: "Close overlay" },
    ],
  },
  {
    id: "editor",
    title: "Editor",
    summary: "Daily editing without leaving the studio.",
    points: [
      "Tabs keep several files open. A dot marks unsaved changes.",
      "Save runs the detected formatter and keeps a local backup before writing.",
      "Problems collects errors and warnings from open files; click a row to jump to the line.",
      "Inline error lens shows the first error or warning at the end of each line.",
      "Preview, changes and assets stay in the right panel.",
    ],
  },
  {
    id: "language",
    title: "Language intelligence",
    summary: "Hover, completion, diagnostics and navigation per file type.",
    points: [
      "Syntax highlighting and editing work for every supported language, even without a server.",
      "TypeScript, JavaScript, Python, Go, Rust, PHP, C/C++, Ruby, C#, Lua, Java and more can use a language server.",
      "Hover shows types and documentation; completion uses the server suggestions.",
      "F12 and Cmd/Ctrl+Click jump to a definition; Shift+F12 lists references.",
      "Install the server for your platform to enable diagnostics and navigation.",
    ],
  },
  {
    id: "agent",
    title: "Agent workflow",
    summary: "Plan, build, verify and continue safely.",
    points: [
      "Choose an agent profile: Auto, Frontend, Backend, Fullstack, Security, Reviewer, Test or Game.",
      "Skills add specialist checklists. The planner and reviewers use the same checklist.",
      "Up to three independent build tasks or research agents can run together.",
      "Build limits are 60 tasks and 240 minutes. Continue and automatic continuation keep long work moving.",
      "Stop always stays available; a token stop resets the failed task budget.",
    ],
  },
  {
    id: "tools",
    title: "Tools",
    summary: "Everything around the code.",
    points: [
      "Terminal runs shell commands with history and search.",
      "Tests use a configurable timeout; failures jump to the source line.",
      "Checks run typecheck, lint, format check and build.",
      "Git shows changes, history and diffs; the change report summarizes agent edits.",
      "Data Studio, Notes, Todo, Reminders and the portal skeleton cover non-code work.",
    ],
  },
  {
    id: "permissions",
    title: "Permissions & safety",
    summary: "Control what the agent may read, run and change.",
    points: [
      "Command permissions are grouped as read, build, install, network, git, destructive and other.",
      "Choose allow, ask or deny per category from Settings → Permissions.",
      "File writes keep a local backup; destructive commands always ask by default.",
      "The Stop button ends the run without discarding the plan or completed tasks.",
    ],
  },
  {
    id: "conversations",
    title: "Conversations & context",
    summary: "Keep project history useful without sending everything.",
    points: [
      "Start a new conversation per task from the sidebar; old ones stay searchable.",
      "Older turns compress into requests, decisions and open items; the last turns stay verbatim.",
      "Export all project conversations to Markdown from the chat header.",
      "Attach files, code selections and notes when the answer needs more context.",
    ],
  },
  {
    id: "platforms",
    title: "macOS & Windows",
    summary: "Same features with platform-specific commands.",
    points: [
      "macOS uses Cmd; Windows and Linux use Ctrl for the same shortcuts.",
      "Windows installs try winget first, then Chocolatey, then a manual download link.",
      "npm-based language servers install with npm install -g <package>.",
      "When a tool is missing, the Checks panel and this guide show the command for your platform.",
    ],
  },
  {
    id: "local",
    title: "Local & privacy",
    summary: "What stays on the machine.",
    points: [
      "Projects, settings, prompts, skills and conversations stay in local storage.",
      "API keys are stored locally. Cloud models receive only the context you send.",
      "Offline mode uses local Ollama models and keeps syntax editing and project search available.",
      "File writes create a local backup before replacing the content.",
    ],
  },
  {
    id: "updates",
    title: "Release & updates",
    summary: "Stay on the current build.",
    points: [
      "Settings → General checks for updates from the published release metadata.",
      "macOS builds are signed and notarized; Windows builds are produced by CI.",
      "Version, commit and platform are shown in the update card.",
      "The comparison page and capability checklist are updated with every release.",
    ],
  },
];

function platformHint(): string {
  if (typeof navigator === "undefined") return "";
  const data = (navigator as Navigator & { userAgentData?: { platform?: string } })
    .userAgentData;
  return `${data?.platform ?? ""} ${navigator.platform ?? ""} ${navigator.userAgent ?? ""}`;
}

export function isMacPlatform(): boolean {
  return /Mac|iPhone|iPad/i.test(platformHint());
}

export function isWindowsPlatform(): boolean {
  return /Win/i.test(platformHint());
}
