import fs from "node:fs/promises";
import path from "node:path";

import type { AnalysisResult } from "../../shared/types";
import { loadAnalysis } from "./store";
import { setSkillEnabled } from "./skills";

export interface ProjectSkillResult {
  name: string;
  key: string;
  path: string;
  content: string;
}

function topFolders(files: string[]): string[] {
  const counts = new Map<string, number>();
  for (const file of files) {
    const folder = file.split("/")[0];
    if (!folder || folder === file) continue;
    counts.set(folder, (counts.get(folder) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, 8)
    .map(([folder]) => folder);
}

export function buildProjectSkillBody(
  analysis: Pick<AnalysisResult, "projectName" | "frameworks" | "languages" | "files" | "tooling">,
  packageScripts: Record<string, string> = {},
): string {
  const frameworks = (analysis.frameworks ?? []).filter(Boolean);
  const languages = Object.entries(analysis.languages ?? {})
    .sort((left, right) => right[1] - left[1])
    .slice(0, 6)
    .map(([name, count]) => `${name} (${count})`);
  const tooling = analysis.tooling;
  const commands = [
    ...(tooling?.typecheckCommands ?? []).map((command) => `- Typecheck: \`${command}\``),
    ...(tooling?.testCommands ?? []).map((command) => `- Test: \`${command}\``),
    ...(tooling?.buildCommands ?? []).map((command) => `- Build: \`${command}\``),
    ...(tooling?.lintCommands ?? []).map((command) => `- Lint: \`${command}\``),
  ];
  return [
    `# ${analysis.projectName} conventions`,
    "",
    "Use this skill for changes in this project. Follow the existing structure before introducing a new pattern.",
    "",
    "## Stack",
    frameworks.length ? `- Frameworks: ${frameworks.join(", ")}` : "- Frameworks: not detected",
    languages.length ? `- Languages: ${languages.join(", ")}` : "- Languages: not detected",
    analysis.files.length ? `- Files indexed: ${analysis.files.length}` : "",
    "",
    "## Important folders",
    ...topFolders(analysis.files.map((file) => file.path)).map((folder) => `- \`${folder}/\``),
    "",
    "## Commands",
    commands.length ? commands.join("\n") : "- No project command was detected; inspect package scripts first.",
    "",
    "## Working rules",
    "- Read the nearest existing implementation before editing; reuse its naming and import style.",
    "- Keep changes scoped to the request; do not reformat unrelated files.",
    "- Preserve public API contracts and existing routes unless the task explicitly changes them.",
    "- Run the detected typecheck/test/build command and report the real exit code.",
    "- If a command or tool is missing, say which one is missing and continue with the checks that are available.",
    "",
    "## Package scripts",
    ...(Object.keys(packageScripts).length > 0
      ? Object.entries(packageScripts)
          .slice(0, 20)
          .map(([name, command]) => `- \`npm run ${name}\` → \`${command}\``)
      : ["- No package scripts were detected."]),
    "",
  ]
    .filter((line) => line !== "")
    .join("\n");
}

export async function generateProjectSkill(projectId: string): Promise<ProjectSkillResult> {
  const analysis = await loadAnalysis(projectId);
  let packageScripts: Record<string, string> = {};
  try {
    const raw = await fs.readFile(path.join(analysis.rootPath, "package.json"), "utf8");
    const parsed = JSON.parse(raw) as { scripts?: Record<string, string> };
    packageScripts = parsed.scripts ?? {};
  } catch {
    packageScripts = {};
  }
  const body = buildProjectSkillBody(analysis, packageScripts);
  const directory = path.join(analysis.rootPath, ".cie", "skills", "project-conventions");
  await fs.mkdir(directory, { recursive: true });
  const file = path.join(directory, "SKILL.md");
  const description = `Project-specific conventions for ${analysis.projectName}${
    analysis.frameworks?.length ? ` (${analysis.frameworks.join(", ")})` : ""
  }.`;
  const document = [
    "---",
    "name: Project Conventions",
    `description: ${description}`,
    "---",
    "",
    body,
    "",
  ].join("\n");
  await fs.writeFile(file, document, "utf8");
  const key = "project:project-cie:project-conventions";
  await setSkillEnabled(analysis.rootPath, projectId, key, true).catch(() => undefined);
  return { name: "Project Conventions", key, path: file, content: document };
}
