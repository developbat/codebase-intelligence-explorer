import type {
  Spec,
  SpecAction,
  SpecBehavior,
  SpecObservation,
  SpecRelation,
  SpecTier,
  SpecBehaviorKind,
  SpecControl,
} from "../../../shared/spec";
import { behaviorRelations } from "../../../shared/spec";
import { lintSpec } from "./specLint";
import fs from "node:fs/promises";
import path from "node:path";
import type { AnalysisResult } from "../../../shared/types";
import type { IntentAnalysis } from "../../../shared/intent";
import type { AiTokenUsage } from "../../../shared/ai";
import type { SpecBinding } from "../../../shared/spec";
import { chat, type NativeToolDefinition } from "./providers";
import { resolveAgentRole } from "./settings";
import { buildSpecSkeleton, mergeSpecSkeletons } from "./specSkeleton";
import { attachGameOracle } from "./specOraclePlanner";
import { recordUsage } from "./usage";

export const SPEC_PLANNER_RULES = `IMPORTANT: when spec verification is enabled, the top-level JSON object must contain a "spec" field in addition to "tasks". A reply without "spec" is invalid.
When spec verification is enabled, also return a "spec" object:
{"spec":{"behaviors":[{"id":"b1","text":"observable behavior","tier":"core","given":[],"when":[{"do":"click","ref":"Go"}],"then":[{"op":"changed","left":{"read":"text","ref":"Hint"}}],"provenance":"user"}],"preserve":[],"oracles":[]}}
Spec rules:
- "ref" is a semantic name, never a CSS selector. The executor binds it to the DOM later.
- Observation read: text | count | attr | style | visible | exists. Relation op: eq | ne | gt | lt | changed | unchanged.
- A literal is allowed only as right:{literal: value, source:"user"} when the user explicitly stated that exact value. Never invent a literal.
- Prefer changed/unchanged relations over exact values. One assertion per relation. At most 3 behaviors.
- Every behavior must have at least one "then" relation. If no reliable relation exists, omit the behavior instead of returning an empty one.
- For a build/edit with no runtime trigger, use "when":[] and a static target relation, for example {"when":[],"then":[{"op":"eq","left":{"read":"text","ref":"Hint"},"right":{"literal":"Hazır","source":"user"}}]}. A static then is a final-state assertion, not a vacuous check.
- Never put locator, selector, expectation or code fields in the spec.`;

const READS = new Set<SpecObservation["read"]>([
  "text",
  "count",
  "attr",
  "style",
  "visible",
  "exists",
]);
const OPS = new Set<SpecRelation["op"]>([
  "eq",
  "ne",
  "gt",
  "lt",
  "changed",
  "unchanged",
]);
const ACTIONS = new Set<SpecAction["do"]>(["click", "rclick", "fill", "press", "flagMine", "wait", "loseGame", "winGame"]);
const TIERS = new Set<SpecTier>(["core", "extended"]);

function text(value: unknown, limit: number): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, limit) : undefined;
}

function semanticRef(value: unknown): string | undefined {
  const ref = text(value, 80);
  if (!ref) return undefined;
  // A selector in the spec is an executor leak, not a binding.
  if (/[#.\[\]>+~:]/.test(ref)) return undefined;
  // Models often emit human-readable names such as "Page heading" or
  // "Add button". Normalize them to a stable camelCase ref instead of
  // rejecting an otherwise valid assertion.
  const camel = ref
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((part, index) =>
      index === 0 ? part : part.charAt(0).toUpperCase() + part.slice(1),
    )
    .join("");
  return camel || undefined;
}

function observation(value: unknown): SpecObservation | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  const read = typeof record.read === "string" ? (record.read as SpecObservation["read"]) : null;
  const ref = semanticRef(record.ref);
  if (!read || !READS.has(read) || !ref) return undefined;
  const name = text(record.name, 80);
  return { read, ref, ...(name ? { name } : {}) };
}

function relation(value: unknown): SpecRelation | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  const op = typeof record.op === "string" ? (record.op as SpecRelation["op"]) : null;
  const left = observation(record.left);
  if (!op || !OPS.has(op) || !left) return undefined;
  if (op === "changed" || op === "unchanged") return { op, left };
  const right = record.right;
  if (!right || typeof right !== "object" || Array.isArray(right)) return undefined;
  const rightRecord = right as Record<string, unknown>;
  if (rightRecord.source === "user" && ["string", "number", "boolean"].includes(typeof rightRecord.literal)) {
    return { op, left, right: { literal: rightRecord.literal as string | number | boolean, source: "user" } };
  }
  const rightObservation = observation(right);
  return rightObservation ? { op, left, right: rightObservation } : undefined;
}

function action(value: unknown): SpecAction | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  const doValue = typeof record.do === "string" ? (record.do as SpecAction["do"]) : null;
  const ref = semanticRef(record.ref);
  if (!doValue || !ACTIONS.has(doValue) || !ref) return undefined;
  const valueText = text(record.value, 200);
  const keys = Array.isArray(record.keys)
    ? record.keys
        .filter((key): key is string => typeof key === "string" && key.trim().length > 0)
        .map((key) => key.trim().slice(0, 40))
        .slice(0, 8)
    : undefined;
  return {
    do: doValue,
    ref,
    ...(valueText ? { value: valueText } : {}),
    ...(keys && keys.length > 0 ? { keys } : {}),
  };
}

function behavior(value: unknown, index: number): SpecBehavior | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  const textValue = text(record.text, 240);
  if (!textValue) return undefined;
  const kindValue =
    record.kind === "target" || record.kind === "invariant"
      ? (record.kind as SpecBehaviorKind)
      : "interaction";
  const covers = Array.isArray(record.covers)
    ? [
        ...new Set(
          record.covers
            .filter((item): item is string => typeof item === "string")
            .map((item) => item.trim().slice(0, 80))
            .filter(Boolean),
        ),
      ].slice(0, 500)
    : undefined;
  const relationList = (value: unknown): SpecRelation[] =>
    Array.isArray(value)
      ? value.map(relation).filter((item): item is SpecRelation => Boolean(item)).slice(0, 6)
      : [];
  const given = Array.isArray(record.given)
    ? record.given.map(relation).filter((item): item is SpecRelation => Boolean(item)).slice(0, 6)
    : [];
  const when = Array.isArray(record.when)
    ? record.when.map(action).filter((item): item is SpecAction => Boolean(item)).slice(0, 6)
    : [];
  const rawThen = relationList(record.then);
  // changed/unchanged needs a before/after action. Static build targets must
  // use eq/ne/visible/exists with a user literal instead.
  const then = when.length > 0
    ? rawThen
    : rawThen.filter((item) => item.op !== "changed" && item.op !== "unchanged");
  const to = relationList(record.to).filter(
    (item) => item.op !== "changed" && item.op !== "unchanged",
  );
  const holds = relationList(record.holds).filter(
    (item) => item.op !== "changed" && item.op !== "unchanged",
  );
  const control: SpecControl | undefined =
    record.control === "blank-dom" || record.control === "baseline"
      ? record.control
      : undefined;
  const effectiveThen = kindValue === "interaction" ? then : [];
  const effectiveWhen = kindValue === "interaction" ? when : [];
  const effectiveTo = kindValue === "target" ? to : undefined;
  const effectiveHolds = kindValue === "invariant" ? holds : undefined;
  const rawOracle = record.oracle;
  const oracle =
    rawOracle && typeof rawOracle === "object" && !Array.isArray(rawOracle)
      ? (() => {
          const oracleRecord = rawOracle as Record<string, unknown>;
          const name = text(oracleRecord.name, 80);
          if (!name) return undefined;
          const id = text(oracleRecord.id, 80);
          const expect =
            oracleRecord.expect === "fail" ? ("fail" as const) : ("ok" as const);
          return { name, ...(id ? { id } : {}), expect };
        })()
      : undefined;
  if (kindValue === "target" && (!effectiveTo || effectiveTo.length === 0) && !oracle) {
    return undefined;
  }
  if (kindValue === "invariant" && (!effectiveHolds || effectiveHolds.length === 0) && !oracle) {
    return undefined;
  }
  const tier = typeof record.tier === "string" && TIERS.has(record.tier as SpecTier)
    ? (record.tier as SpecTier)
    : "core";
  return {
    id: text(record.id, 40) ?? `b${index + 1}`,
    text: textValue,
    tier,
    kind: kindValue,
    ...(covers && covers.length > 0 ? { covers } : {}),
    ...(oracle ? { oracle } : {}),
    given,
    when: effectiveWhen,
    then: effectiveThen,
    ...(effectiveTo ? { to: effectiveTo } : {}),
    ...(effectiveHolds ? { holds: effectiveHolds } : {}),
    ...(control ? { control } : {}),
    provenance: record.provenance === "user" ? "user" : "derived",
  };
}

/** A provider may return the tool envelope as text instead of a parsed call. */
function unwrapSpecEnvelope(value: unknown): unknown {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const record = value as Record<string, unknown>;
  if (record.spec && typeof record.spec === "object") return record.spec;
  const args = record.args ?? record.arguments;
  if (args && typeof args === "object" && !Array.isArray(args)) {
    const nested = (args as Record<string, unknown>).spec ?? args;
    return nested;
  }
  if (typeof args === "string") {
    try {
      const parsed = JSON.parse(args) as Record<string, unknown>;
      return parsed.spec ?? parsed;
    } catch {
      return value;
    }
  }
  return value;
}

/** Defensive parser: an invalid spec is omitted, never allowed to break planning. */
export function parseSpec(value: unknown): Spec | undefined {
  value = unwrapSpecEnvelope(value);
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  const behaviors = Array.isArray(record.behaviors)
    ? record.behaviors
        .map(behavior)
        .filter((item): item is SpecBehavior => Boolean(item))
        .slice(0, 6)
    : [];
  if (behaviors.length === 0) return undefined;
  return {
    id: text(record.id, 80) ?? "planner-spec",
    rev: 1,
    behaviors,
    preserve: [],
    oracles: [],
  };
}

/**
 * A planner-emitted spec is accepted only when every behavior is real and
 * covers a checklist atom. Otherwise the dedicated skeleton/spec writer owns
 * the spec; this prevents empty interaction behaviors from bypassing lint.
 */
export function usablePlannerSpec(value: unknown): Spec | undefined {
  const parsed = parseSpec(value);
  if (!parsed) return undefined;
  const behaviors = parsed.behaviors.filter(
    (behavior) => behaviorRelations(behavior).length > 0 || Boolean(behavior.oracle),
  );
  if (behaviors.length === 0) return undefined;
  const spec = { ...parsed, behaviors };
  if (lintSpec(spec, { requireCovers: true }).length > 0) return undefined;
  return spec;
}

export function compactSpec(spec: Spec): string {
  return JSON.stringify({
    rev: spec.rev,
    behaviors: spec.behaviors.map((item) => ({
      id: item.id,
      text: item.text,
      tier: item.tier,
      kind: item.kind ?? "interaction",
      covers: item.covers,
      ...(item.oracle ? { oracle: item.oracle } : {}),
      given: item.given,
      when: item.when,
      then: item.then,
      ...(item.to ? { to: item.to } : {}),
      ...(item.holds ? { holds: item.holds } : {}),
      ...(item.control ? { control: item.control } : {}),
    })),
  });
}


function extractJson(text: string): unknown {
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) return undefined;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return undefined;
  }
}

const SPEC_TOOL: NativeToolDefinition = {
  type: "function",
  function: {
    name: "emit_spec",
    description:
      "Emit the verification spec. The executor binds semantic refs to DOM selectors; never put selectors or check steps in the spec.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        spec: {
          type: "object",
          additionalProperties: false,
          properties: {
            behaviors: {
              type: "array",
              minItems: 1,
              maxItems: 3,
              items: {
                type: "object",
                additionalProperties: false,
                properties: {
                  id: { type: "string" },
                  text: { type: "string" },
                  tier: { type: "string", enum: ["core", "extended"] },
                  covers: { type: "array", items: { type: "string" } },
                  oracle: {
                    type: "object",
                    additionalProperties: false,
                    properties: {
                      id: { type: "string" },
                      name: { type: "string" },
                      expect: { type: "string", enum: ["ok", "fail"] },
                    },
                    required: ["name"],
                  },
                  given: {
                    type: "array",
                    items: { $ref: "#/$defs/relation" },
                  },
                  when: {
                    type: "array",
                    items: {
                      type: "object",
                      additionalProperties: false,
                      properties: {
                        do: { type: "string", enum: ["click", "rclick", "fill", "press"] },
                        ref: { type: "string" },
                        value: { type: "string" },
                        keys: { type: "array", items: { type: "string" } },
                      },
                      required: ["do", "ref"],
                    },
                  },
                  then: {
                    type: "array",
                    minItems: 1,
                    items: { $ref: "#/$defs/relation" },
                  },
                  provenance: { type: "string", enum: ["user", "derived"] },
                },
                required: ["text", "then"],
              },
            },
          },
          required: ["behaviors"],
        },
      },
      required: ["spec"],
    },
  },
};

const SPEC_TOOL_DEFS = {
  $defs: {
    observation: {
      type: "object",
      additionalProperties: false,
      properties: {
        read: { type: "string", enum: ["text", "count", "attr", "style", "visible", "exists"] },
        ref: { type: "string" },
        name: { type: "string" },
      },
      required: ["read", "ref"],
    },
    relation: {
      type: "object",
      additionalProperties: false,
      properties: {
        op: { type: "string", enum: ["eq", "ne", "gt", "lt", "changed", "unchanged"] },
        left: { $ref: "#/$defs/observation" },
        right: {
          anyOf: [
            { $ref: "#/$defs/observation" },
            {
              type: "object",
              additionalProperties: false,
              properties: {
                literal: { type: ["string", "number", "boolean"] },
                source: { type: "string", enum: ["user"] },
              },
              required: ["literal", "source"],
            },
          ],
        },
      },
      required: ["op", "left"],
    },
  },
} as const;

const SPEC_WRITER_PROMPT = `You are a formal verification spec writer. Call the emit_spec tool. Do not return prose. The tool schema enforces the shape.
The executor writes code but must never write checks or expected values. You write the spec it will be verified against.
Shape:
{"spec":{"behaviors":[{"id":"b1","text":"observable behavior","tier":"core","given":[],"when":[],"then":[{"op":"eq","left":{"read":"text","ref":"Hint"},"right":{"literal":"Hazır","source":"user"}}],"provenance":"user"}],"preserve":[],"oracles":[]}}
Rules:
- Semantic refs only, never CSS selectors or code. Use camelCase identifiers (PageHeading, AddButton, TaskInput, TaskItem); never spaces. The executor binds refs to the DOM.
- read: text | count | attr | style | visible | exists. op: eq | ne | gt | lt | changed | unchanged.
- A literal may appear only in right:{literal:...,source:"user"} when the user explicitly stated that exact value.
- Every behavior must have at least one then relation. Omit a behavior instead of returning an empty then.
- Build/edit final state: when:[] and a static then relation is valid, but it MUST use eq/ne/gt/lt/visible/exists with a user literal. changed/unchanged is invalid without at least one action.
- Interaction behavior: use when actions and changed/unchanged.
- At most 3 behaviors. One assertion per relation.
- "covers" lists the checklist item ids this behavior proves. Every core behavior must cover at least one item; every checklist item should be covered by exactly one core behavior.
- Never put locator, selector, expectation, code or test-step fields in the spec.`;

/**
 * The spec writer may omit covers, repeat a checklist id, or invent one. Repair
 * that here instead of rejecting an otherwise valid spec: each behavior keeps
 * at most one unique id, and an uncovered behavior takes the next free item.
 */
export function repairSpecCovers(spec: Spec, checklistIds?: string[]): Spec {
  const allowed = new Set((checklistIds ?? []).filter(Boolean));
  if (allowed.size === 0) return spec;
  const used = new Set<string>();
  const behaviors: SpecBehavior[] = [];
  for (const behavior of spec.behaviors) {
    const hasOracle = Boolean(behavior.oracle?.name);
    const covers: string[] = [];
    for (const id of behavior.covers ?? []) {
      if (!allowed.has(id) || covers.includes(id)) continue;
      // Oracle behaviors may re-cover an item already covered by a static
      // behavior: both must pass, so dropping the oracle would weaken the gate.
      if (used.has(id) && !hasOracle) continue;
      covers.push(id);
    }
    if (covers.length === 0) {
      const next = hasOracle
        ? [...allowed][0]
        : [...allowed].find((id) => !used.has(id));
      if (next) covers.push(next);
    }
    if (covers.length === 0) continue;
    for (const id of covers) used.add(id);
    behaviors.push({ ...behavior, covers });
  }
  return { ...spec, behaviors };
}

export async function planVerificationSpec(
  analysis: AnalysisResult,
  goal: string,
  intent?: IntentAnalysis,
  options: {
    language?: string;
    signal?: AbortSignal;
    checklist?: Array<{ id: string; title: string; acceptance?: string }>;
  } = {},
): Promise<{ spec: Spec; binding?: SpecBinding; tokenUsage?: AiTokenUsage } | null> {
  const checklist = options.checklist ?? [];
  const skeleton =
    checklist.length > 0
      ? buildSpecSkeleton(
          checklist.map((item) => ({
            id: item.id,
            title: item.title,
            acceptance: item.acceptance ?? "",
          })),
        )
      : null;
  const attach = (spec: Spec) => {
    const attached = attachGameOracle(spec, goal, checklist);
    return {
      spec: attached.spec,
      ...(attached.binding ? { binding: attached.binding } : {}),
    };
  };
  const emptySpec: Spec = {
    id: "goal-skeleton",
    rev: 1,
    behaviors: [],
    preserve: [],
    oracles: [],
  };
  const skeletonBase =
    skeleton && skeleton.spec.behaviors.length > 0 ? skeleton.spec : emptySpec;
  const attachedSkeleton = attach(skeletonBase);
  const skeletonResult =
    attachedSkeleton.spec.behaviors.length > 0 ? attachedSkeleton : null;
  const config = await resolveAgentRole("main").catch(() => null);
  if (!config) return skeletonResult;
  const intentFacts = intent
    ? [
        `Understanding: ${intent.understanding}`,
        intent.normalizedRequest ? `Normalized request: ${intent.normalizedRequest}` : "",
        intent.behaviors?.length
          ? `Behaviors: ${JSON.stringify(
              intent.behaviors.map((behavior) => ({
                target: behavior.target,
                details: behavior.details,
                acceptance: behavior.acceptance,
                evidence: behavior.evidence,
              })),
            )}`
          : "",
        intent.preserve ? `Preserve: ${JSON.stringify(intent.preserve)}` : "",
      ]
        .filter(Boolean)
        .join("\n")
    : "";
  const messages: Parameters<typeof chat>[1] = [
    { role: "system", content: SPEC_WRITER_PROMPT },
    {
      role: "user",
      content: [
        `Language: ${options.language ?? intent?.language ?? "en"}`,
        `User goal:\n${goal.trim()}`,
        intentFacts,
        checklist.length
          ? `Checklist items (cover each id with exactly one core behavior):\n${checklist
              .map((item) =>
                `- ${item.id}: ${item.title}${item.acceptance ? ` (acceptance: ${item.acceptance.slice(0, 240)})` : ""}`,
              )
              .join("\n")}`
          : "",
      ]
        .filter(Boolean)
        .join("\n\n"),
    },
  ];
  let tokenUsage: AiTokenUsage | undefined;
  const addTokens = (usage?: AiTokenUsage) => {
    if (!usage) return;
    tokenUsage = tokenUsage
      ? {
          inputTokens: tokenUsage.inputTokens + usage.inputTokens,
          outputTokens: tokenUsage.outputTokens + usage.outputTokens,
          totalTokens: tokenUsage.totalTokens + usage.totalTokens,
        }
      : usage;
  };
  let text = "";
  try {
    text = await chat(config, messages, {
      maxTokens: 2_500,
      temperature: 0.1,
      timeoutMs: 90_000,
      tools: [SPEC_TOOL],
      toolChoice: "required",
      signal: options.signal,
      onUsage: addTokens,
    });
  } catch {
    return skeletonResult;
  }
  const normalize = (value: unknown): { usable?: Spec; errors: string[] } => {
    const parsed = parseSpec(value);
    const filtered = parsed
      ? {
          ...parsed,
          behaviors: parsed.behaviors.filter(
            (behavior) => behaviorRelations(behavior).length > 0,
          ),
        }
      : undefined;
    const usable = filtered
      ? repairSpecCovers(
          filtered,
          options.checklist?.map((item) => item.id),
        )
      : undefined;
    if (!usable || usable.behaviors.length === 0) {
      return { errors: ["no usable behaviors"] };
    }
    return {
      usable,
      errors: lintSpec(usable, { requireCovers: Boolean(options.checklist?.length) }),
    };
  };
  let result = normalize(extractJson(text));
  if (!result.usable || result.errors.length > 0) {
    // The provider may ignore JSON-schema constraints. Ask once with the exact
    // lint errors so the same model can repair only the rejected parts.
    try {
      const corrected = await chat(
        config,
        [
          ...messages,
          { role: "assistant", content: text },
          {
            role: "user",
            content: `Rejected: ${result.errors.slice(0, 4).join("; ")}.
Fix only these issues and call emit_spec again. Set covers to the checklist item ids. For a static build target use kind:"target", when:[], and to:[{op:"eq",left:{read:"text",ref:"Hint"},right:{literal:"value",source:"user"}}]. For a runtime interaction use kind:"interaction", when:[{do:"click",ref:"Go"}], then:[{op:"changed",left:{read:"text",ref:"Hint"}}]. For an invariant use kind:"invariant", holds:[...], control:"blank-dom". Every behavior needs at least one relation and every literal needs source:"user".`,
          },
        ],
        {
          maxTokens: 2_500,
          temperature: 0.1,
          timeoutMs: 90_000,
          tools: [SPEC_TOOL],
          toolChoice: "required",
          signal: options.signal,
          onUsage: addTokens,
        },
      );
      result = normalize(extractJson(corrected));
    } catch {
      return skeletonResult;
    }
  }
  if (!result.usable || result.errors.length > 0) return skeletonResult;
  const usable =
    skeleton && skeleton.spec.behaviors.length > 0
      ? mergeSpecSkeletons(
          skeleton.spec,
          result.usable,
          checklist.map((item) => item.id),
        )
      : result.usable;
  if (lintSpec(usable, { requireCovers: checklist.length > 0 }).length > 0) {
    return skeletonResult;
  }
  if (tokenUsage) {
    await recordUsage({
      projectId: analysis.id,
      provider: config.id,
      model: config.model,
      kind: "tasks.plan",
      inputTokens: tokenUsage.inputTokens,
      outputTokens: tokenUsage.outputTokens,
      totalTokens: tokenUsage.totalTokens,
    }).catch(() => undefined);
  }
  return { ...attach(usable), tokenUsage };
}


/** Test/fixture hook: a pre-seeded spec and binding under .cie/agent/spec.json. */
export async function loadSpecFile(
  rootPath: string,
): Promise<{ spec?: Spec; binding?: SpecBinding } | null> {
  try {
    const raw = JSON.parse(
      await fs.readFile(path.join(rootPath, ".cie", "agent", "spec.json"), "utf8"),
    ) as { spec?: unknown; binding?: unknown };
    const spec = parseSpec(raw.spec ?? raw);
    const bindingValue = raw.binding;
    const binding =
      bindingValue &&
      typeof bindingValue === "object" &&
      !Array.isArray(bindingValue) &&
      typeof (bindingValue as { specRev?: unknown }).specRev === "number" &&
      (bindingValue as { refs?: unknown }).refs &&
      typeof (bindingValue as { refs?: unknown }).refs === "object"
        ? (bindingValue as SpecBinding)
        : undefined;
    return {
      spec: spec?.behaviors.some(
        (behavior) => behaviorRelations(behavior).length > 0 || Boolean(behavior.oracle),
      )
        ? spec
        : undefined,
      binding,
    };
  } catch {
    return null;
  }
}
