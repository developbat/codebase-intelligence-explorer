import {
  listSkills,
  loadSkillForRun,
  setSkillEnabled,
} from "../../skills";
import {
  installSkills,
  previewSkillSource,
  removeInstalledSkill,
} from "../../skillInstall";
import { searchSkillCatalog } from "../../skillSearch";
import type { AgentToolHandler, AgentToolResult } from "./types";

const listSkillsHandler: AgentToolHandler = async (context): Promise<AgentToolResult> => {
  const listed = await listSkills(context.analysis.rootPath, context.projectId);
  const enabled = listed.skills.filter((skill) => skill.enabled);
  context.log("info", "Skills listed", `${listed.skills.length} total · ${enabled.length} enabled`);
  return {
    observation: [
      `${listed.skills.length} skills · ${enabled.length} enabled`,
      ...listed.skills.slice(0, 30).map(
        (skill) =>
          `${skill.enabled ? "on" : "off"} · ${skill.name} · ${skill.scope} · ${skill.key}${
            skill.description ? ` · ${skill.description}` : ""
          }`,
      ),
    ].join("\n"),
    ok: true,
  };
};

const loadSkillHandler: AgentToolHandler = async (context): Promise<AgentToolResult> => {
  const key = typeof context.args.key === "string" ? context.args.key.trim() : "";
  if (!key) throw new Error("A skill key is required. Use list_skills to find it.");
  const skill = await loadSkillForRun(context.analysis.rootPath, context.projectId, key);
  context.log("info", "Skill loaded", `${skill.record.name} · ${skill.content.length} chars`);
  return {
    observation: [
      `Skill loaded for this run: ${skill.record.name} (${skill.record.key}) · ${skill.record.scope}`,
      skill.record.description ? `Description: ${skill.record.description}` : "",
      skill.record.allowedTools ? `Tools: ${skill.record.allowedTools}` : "",
      "",
      skill.content,
    ]
      .filter((line) => line !== "")
      .join("\n"),
    ok: true,
  };
};

const searchSkillsHandler: AgentToolHandler = async (context): Promise<AgentToolResult> => {
  const query = typeof context.args.query === "string" ? context.args.query.trim() : "";
  if (query.length < 2) throw new Error("Enter at least 2 characters to search skills.");
  try {
    const result = await searchSkillCatalog(query, {
      owner: typeof context.args.owner === "string" ? context.args.owner : undefined,
      limit: Number(context.args.limit) || undefined,
    });
    context.log("info", "Skill catalog searched", `${result.skills.length} results`);
    return {
      observation: [
        `${result.skills.length} catalog result(s) for "${query}".`,
        ...result.skills.map(
          (item) =>
            `${item.source}@${item.skillId} · ${item.name} · ${item.installs} installs · ${item.url}`,
        ),
        "Install only after preview_skill_source and explicit user approval.",
      ].join("\n"),
      ok: true,
    };
  } catch {
    const local = await listSkills(context.analysis.rootPath, context.projectId).catch(() => null);
    const needle = query.toLowerCase();
    const matches = (local?.skills ?? []).filter((skill) =>
      [skill.name, skill.key, skill.description ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(needle),
    );
    context.log(
      "warn",
      "Skill catalog offline",
      matches.length > 0 ? `${matches.length} local matches` : "no local match",
    );
    return {
      observation: [
        `Skill catalog is unreachable (offline). Local skill matches for "${query}": ${matches.length}.`,
        ...matches.slice(0, 10).map(
          (skill) =>
            `${skill.enabled ? "on" : "off"} · ${skill.name} · ${skill.key} · ${skill.description ?? ""}`,
        ),
        matches.length === 0
          ? "No local match. Continue with the available tools or ask the user before installing a new skill."
          : "Use load_skill for a local match; a public install will be available when the network returns.",
      ].join("\n"),
      ok: true,
    };
  }
};

const previewSkillSourceHandler: AgentToolHandler = async (
  context,
): Promise<AgentToolResult> => {
  const source = typeof context.args.source === "string" ? context.args.source.trim() : "";
  if (!source) throw new Error("A skill source is required.");
  const preview = await previewSkillSource(
    source,
    typeof context.args.ref === "string" ? context.args.ref : undefined,
  );
  context.log("success", "Skill source previewed", `${preview.candidates.length} candidates`);
  return {
    observation: [
      `${preview.repository ?? preview.source} · ${preview.ref} · ${preview.candidates.length} candidates`,
      ...preview.candidates.map(
        (candidate) =>
          `${candidate.name} (id: ${candidate.id}) · ${candidate.files.length} files${
            candidate.hasScripts ? " · contains scripts (never executed)" : ""
          } · ${candidate.description || "no description"}`,
      ),
      ...preview.warnings,
    ].join("\n"),
    ok: true,
  };
};

const installSkillHandler: AgentToolHandler = async (context): Promise<AgentToolResult> => {
  const source = typeof context.args.source === "string" ? context.args.source.trim() : "";
  const skills = Array.isArray(context.args.skills)
    ? context.args.skills.filter(
        (item): item is string => typeof item === "string" && item.trim().length > 0,
      )
    : [];
  if (!source) throw new Error("A skill source is required.");
  if (skills.length === 0) {
    throw new Error("Pass candidate ids from preview_skill_source in the skills array.");
  }
  const scope = context.args.scope === "global" ? "global" : "project";
  const allowed = await context.requirePermission(
    "write",
    "install_skill",
    source,
    `Install ${skills.length} skill(s) into ${scope} skills. Scripts are stored but never executed.`,
    { preview: skills.join(", ") },
  );
  if (!allowed) throw new Error("The user denied permission to install these skills.");
  const installed = await installSkills(context.analysis.rootPath, context.projectId, {
    source,
    ref: typeof context.args.ref === "string" ? context.args.ref : undefined,
    skills,
    scope,
    enable: context.args.enable === true,
  });
  context.log(
    "success",
    "Skills installed",
    installed.installed.map((skill) => skill.name).join(", "),
  );
  return {
    observation: [
      `Installed ${installed.installed.length} skill(s) into ${scope}.`,
      ...installed.installed.map(
        (skill) => `${skill.name} · ${skill.key}${skill.enabled ? " · enabled" : ""}`,
      ),
      `Registry: ${installed.registryPath}`,
      ...installed.warnings,
    ].join("\n"),
    ok: true,
  };
};

const setSkillEnabledHandler: AgentToolHandler = async (
  context,
): Promise<AgentToolResult> => {
  const key = typeof context.args.key === "string" ? context.args.key.trim() : "";
  const enabled = context.args.enabled === true;
  if (!key) throw new Error("A skill key is required.");
  const allowed = await context.requirePermission(
    "write",
    "set_skill_enabled",
    key,
    enabled ? "Enable this skill for the agent prompt." : "Disable this skill.",
  );
  if (!allowed) throw new Error("The user denied permission to update this skill.");
  await setSkillEnabled(context.analysis.rootPath, context.projectId, key, enabled);
  context.log("success", "Skill updated", key);
  return { observation: `${key} is now ${enabled ? "enabled" : "disabled"}.`, ok: true };
};

const removeSkillHandler: AgentToolHandler = async (context): Promise<AgentToolResult> => {
  const key = typeof context.args.key === "string" ? context.args.key.trim() : "";
  if (!key) throw new Error("A skill key is required.");
  const allowed = await context.requirePermission(
    "write",
    "remove_skill",
    key,
    "Remove an installed skill folder. This cannot be undone.",
    { destructive: true },
  );
  if (!allowed) throw new Error("The user denied permission to remove this skill.");
  await removeInstalledSkill(context.analysis.rootPath, context.projectId, key);
  context.log("success", "Skill removed", key);
  return { observation: `Removed ${key}.`, ok: true };
};

export const SKILL_TOOL_HANDLERS: Record<string, AgentToolHandler> = {
  list_skills: listSkillsHandler,
  search_skills: searchSkillsHandler,
  load_skill: loadSkillHandler,
  preview_skill_source: previewSkillSourceHandler,
  install_skill: installSkillHandler,
  set_skill_enabled: setSkillEnabledHandler,
  remove_skill: removeSkillHandler,
};
