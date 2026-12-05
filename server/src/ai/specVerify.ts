import crypto from "node:crypto";
import type { BrowserCheckStep } from "../../../shared/browserCheck";
import type {
  Spec,
  SpecBehavior,
  SpecBinding,
  SpecObservation,
  SpecRelation,
  SpecCoverageSummary,
  SpecScenario,
  SpecVerdict,
} from "../../../shared/spec";
import { behaviorActions, behaviorRelations } from "../../../shared/spec";
import { runBrowserCheck } from "../browserCheck";
import { dataRefName } from "./specBinder";
import { runOracle } from "../oracles";
import {
  PROBE_ADAPTER_EXPRESSION,
  oracleProbeContract,
  validateOracleInput,
} from "../oracles/probes";

const SCHEMA_VERSION = 1;

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonical(record[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

function behaviorFor(spec: Spec, behaviorId: string): SpecBehavior {
  const behavior = spec.behaviors.find((item) => item.id === behaviorId);
  if (!behavior) throw new Error(`Spec behavior not found: ${behaviorId}`);
  return behavior;
}

function observationKey(observation: SpecObservation): string {
  return `${observation.read}:${observation.ref}:${observation.name ?? ""}`;
}

function relationObservations(relation: SpecRelation): SpecObservation[] {
  return [
    relation.left,
    ...(relation.right && "ref" in relation.right ? [relation.right] : []),
  ];
}

function usedRefs(behavior: SpecBehavior): string[] {
  const refs = new Set<string>();
  for (const relation of [...behavior.given, ...behaviorRelations(behavior)]) {
    for (const observation of relationObservations(relation)) refs.add(observation.ref);
  }
  for (const action of behaviorActions(behavior)) refs.add(action.ref);
  return [...refs];
}

export function specScenarioHash(
  spec: Spec,
  binding: SpecBinding,
  behaviorId: string,
): string {
  const behavior = behaviorFor(spec, behaviorId);
  const refs = Object.fromEntries(
    usedRefs(behavior).map((ref) => [ref, binding.refs[ref] ?? null]),
  );
  return crypto
    .createHash("sha256")
    .update(
      canonical({
        v: SCHEMA_VERSION,
        behavior,
        refs,
        probe: binding.probe ?? null,
      }),
    )
    .digest("hex")
    .slice(0, 20);
}

function readHelpers(): string {
  return `
  const __refs = __DATA.refs;
  const __observations = __DATA.observations;
  function __elements(ref) {
    return document.querySelectorAll(__refs[ref] || "__missing_ref__");
  }
  function __one(ref) {
    return __elements(ref)[0] || null;
  }
  function __visible(el) {
    if (!el) return false;
    const style = getComputedStyle(el);
    return el.getClientRects().length > 0 && style.display !== "none" && style.visibility !== "hidden";
  }
  function __read(o) {
    const els = __elements(o.ref);
    const el = els[0] || null;
    if (o.read === "count") return els.length;
    if (o.read === "exists") return Boolean(el);
    if (o.read === "visible") return __visible(el);
    if (!el) return null;
    if (o.read === "text") return (el.textContent || "").trim();
    if (o.read === "attr") return o.name ? el.getAttribute(o.name) : null;
    if (o.read === "style") {
      return o.name ? getComputedStyle(el).getPropertyValue(o.name).trim() : null;
    }
    return null;
  }
  function __key(o) {
    return o.read + ":" + o.ref + ":" + (o.name || "");
  }
  function __readAll() {
    const out = {};
    for (const observation of __observations) {
      out[__key(observation)] = __read(observation);
    }
    return out;
  }
  `;
}

/**
 * One generated evaluator. It is created by the verifier, never by the
 * executor, so relation literals and comparisons have a single source.
 */
function relationEvaluator(): string {
  return `
  function __operand(operand, current) {
    if (operand && Object.prototype.hasOwnProperty.call(operand, "literal")) {
      if (operand.source !== "user") {
        return { ok: false, kind: "spec", reason: "non-user literal" };
      }
      return { ok: true, value: operand.literal };
    }
    const key = __key(operand);
    if (!Object.prototype.hasOwnProperty.call(current, key) || current[key] === undefined) {
      return { ok: false, kind: "binding", reason: "unreadable " + key };
    }
    return { ok: true, value: current[key] };
  }
  function __color(value) {
    const probe = document.createElement("span");
    probe.style.color = String(value);
    document.body.appendChild(probe);
    const computed = getComputedStyle(probe).color;
    probe.remove();
    return computed;
  }
  function __compare(left, right, relation) {
    if (
      relation.left &&
      relation.left.read === "style" &&
      /color/i.test(String(relation.left.name || ""))
    ) {
      return __color(left) === __color(right);
    }
    return left === right;
  }
  function __relation(relation, current, baseline) {
    if (relation.op === "changed" || relation.op === "unchanged") {
      const key = __key(relation.left);
      if (!Object.prototype.hasOwnProperty.call(current, key) || !Object.prototype.hasOwnProperty.call(baseline, key)) {
        return { ok: false, kind: "binding", reason: "missing baseline " + key };
      }
      const changed = current[key] !== baseline[key];
      if (relation.op === "changed") {
        return changed
          ? { ok: true, kind: "effect", reason: key + " changed" }
          : { ok: false, kind: "effect", reason: key + " did not change" };
      }
      return !changed
        ? { ok: true, kind: "relation", reason: key + " unchanged" }
        : { ok: false, kind: "relation", reason: key + " changed" };
    }
    const left = __operand(relation.left, current);
    if (!left.ok) return left;
    const right = relation.right ? __operand(relation.right, current) : null;
    if (!right) return { ok: false, kind: "spec", reason: "missing right operand" };
    if (!right.ok) return right;
    let ok = false;
    if (relation.op === "eq") ok = __compare(left.value, right.value, relation);
    else if (relation.op === "ne") ok = !__compare(left.value, right.value, relation);
    else if (relation.op === "gt") ok = Number(left.value) > Number(right.value);
    else if (relation.op === "lt") ok = Number(left.value) < Number(right.value);
    return ok
      ? { ok: true, kind: "relation", reason: __key(relation.left) + " " + relation.op + " ok" }
      : {
          ok: false,
          kind: "relation",
          reason: __key(relation.left) + " expected " + relation.op + " " + String(right.value) + " got " + String(left.value),
        };
  }
  `;
}

function dataScript(
  binding: SpecBinding,
  observations: SpecObservation[],
): string {
  return `const __DATA = ${JSON.stringify({
    refs: Object.fromEntries(
      Object.entries(binding.refs).map(([ref, value]) => [ref, value.locator]),
    ),
    observations,
  })};`;
}

function l1Script(binding: SpecBinding, refs: string[]): string {
  const items = refs.map((ref) => ({
    ref,
    locator: binding.refs[ref]?.locator ?? "",
    cardinality: binding.refs[ref]?.cardinality,
    optional: binding.refs[ref]?.optional === true,
  }));
  return `(() => {
    const items = ${JSON.stringify(items)};
    for (const item of items) {
      if (!item.locator) return "FAIL:binding:" + item.ref + " has no locator";
      const count = document.querySelectorAll(item.locator).length;
      const expected = item.cardinality;
      if (item.optional && count === 0) continue;
      if (expected === undefined ? count === 0 : count !== expected) {
        return "FAIL:binding:" + item.ref + " expected " + (expected === undefined ? ">0" : expected) + " got " + count;
      }
    }
    return "PASS";
  })()`;
}

function baselineScript(
  binding: SpecBinding,
  observations: SpecObservation[],
  given: SpecRelation[],
  then: SpecRelation[],
  hasActions: boolean,
): string {
  return `(() => {
    ${dataScript(binding, observations)}
    ${readHelpers()}
    ${relationEvaluator()}
    const hasActions = ${hasActions ? "true" : "false"};
    const baseline = __readAll();
    window.__specBaseline = baseline;
    for (const relation of ${JSON.stringify(given)}) {
      const result = __relation(relation, baseline, baseline);
      if (!result.ok) return "FAIL:" + result.kind + ":" + result.reason;
    }
    const thenRelations = ${JSON.stringify(then)};
    const staticThen = thenRelations.filter((relation) => relation.op !== "changed" && relation.op !== "unchanged");
    if (
      thenRelations.length > 0 &&
      hasActions &&
      staticThen.length === thenRelations.length &&
      staticThen.every((relation) => __relation(relation, baseline, baseline).ok)
    ) {
      return "FAIL:harness:vacuous check; every expectation is already true before the action";
    }
    return "PASS";
  })()`;
}

function afterScript(
  binding: SpecBinding,
  observations: SpecObservation[],
  then: SpecRelation[],
): string {
  return `(() => {
    ${dataScript(binding, observations)}
    ${readHelpers()}
    ${relationEvaluator()}
    const baseline = window.__specBaseline;
    if (!baseline) return "FAIL:harness:baseline was not captured";
    const current = __readAll();
    for (const relation of ${JSON.stringify(then)}) {
      const result = __relation(relation, current, baseline);
      if (!result.ok) return "FAIL:" + result.kind + ":" + result.reason;
    }
    return "PASS";
  })()`;
}

/**
 * Admission control for invariants. A relation that is also true with no app
 * elements (count 0, missing text/attr/style, invisible) is not an invariant:
 * it is a tautology that can never catch a regression. The control runs the
 * same relations against blank reads and requires at least one to fail.
 */
function blankDomScript(
  binding: SpecBinding,
  observations: SpecObservation[],
  holds: SpecRelation[],
): string {
  return `(() => {
    ${dataScript(binding, observations)}
    ${readHelpers()}
    ${relationEvaluator()}
    const blank = {};
    for (const observation of __observations) {
      blank[__key(observation)] =
        observation.read === "count"
          ? 0
          : observation.read === "exists" || observation.read === "visible"
            ? false
            : null;
    }
    const results = ${JSON.stringify(holds)}.map((relation) => __relation(relation, blank, blank));
    if (results.every((result) => result.ok)) {
      return "FAIL:spec:invariant is vacuous; every holds relation also passes on a blank DOM";
    }
    return "PASS";
  })()`;
}

function actionSteps(binding: SpecBinding, behavior: SpecBehavior): BrowserCheckStep[] {
  const steps: BrowserCheckStep[] = [];
  for (const action of behaviorActions(behavior)) {
    const selector = binding.refs[action.ref]?.locator;
    if (!selector) throw new Error(`Spec action ref is not bound: ${action.ref}`);
    if (action.do === "loseGame" || action.do === "winGame") {
      const probe = binding.probe ?? PROBE_ADAPTER_EXPRESSION;
      const body =
        action.do === "loseGame"
          ? `const mine = state.mineCells[0]; const cell = document.querySelector('.cell[data-row="' + mine[0] + '"][data-col="' + mine[1] + '"]'); if (cell) cell.click();`
          : `const mines = new Set((state.mineCells || []).map((c) => c[0] + ',' + c[1])); const cells = [...document.querySelectorAll('.cell')]; for (const cell of cells) { if (!mines.has(cell.dataset.row + ',' + cell.dataset.col)) cell.click(); }`;
      steps.push({
        action: "eval",
        value: `(() => {
          const fn = (${probe});
          const state = typeof fn === "function" ? fn() : fn;
          const pair = (c) => Array.isArray(c) ? c : typeof c === "string" ? c.split(/[,;:]/).map(Number) : c && typeof c === "object" ? [c.row ?? c.r ?? c.y, c.col ?? c.c ?? c.x] : null;
          if (!state || !Array.isArray(state.mineCells)) return "FAIL:binding:no mineCells";
          state.mineCells = state.mineCells.map(pair).filter((c) => c && c.length === 2);
          ${body}
          return "OK";
        })()`,
        expectText: "OK",
      });
      continue;
    }
    if (action.do === "wait") {
      const ms = Math.max(0, Math.min(10_000, Number(action.value) || 1000));
      steps.push({
        action: "eval",
        value: `new Promise((resolve) => setTimeout(() => resolve("WAITED"), ${ms}))`,
        expectText: "WAITED",
      });
      continue;
    }
    if (action.do === "openSafeCell") {
      const probe = binding.probe ?? PROBE_ADAPTER_EXPRESSION;
      steps.push({
        action: "eval",
        value: `(() => {
          const fn = (${probe});
          const state = typeof fn === "function" ? fn() : fn;
          const pair = (c) => Array.isArray(c) ? c : typeof c === "string" ? c.split(/[,;:]/).map(Number) : c && typeof c === "object" ? [c.row ?? c.r ?? c.y, c.col ?? c.c ?? c.x] : null;
          const mines = new Set(((state && state.mineCells) || []).map(pair).filter(Boolean).map((c) => c[0] + "," + c[1]));
          const opened = new Set(((state && state.openedCells) || []).map(pair).filter(Boolean).map((c) => c[0] + "," + c[1]));
          const cells = [...document.querySelectorAll(".cell")];
          for (const cell of cells) {
            const key = cell.dataset.row + "," + cell.dataset.col;
            if (mines.has(key) || opened.has(key)) continue;
            window.__cieClicked = [Number(cell.dataset.row), Number(cell.dataset.col)];
            cell.click();
            return "OK";
          }
          return "FAIL:no unopened safe cell";
        })()`,
        expectText: "OK",
      });
      continue;
    }
    if (action.do === "flagMine") {
      const probe = binding.probe ?? PROBE_ADAPTER_EXPRESSION;
      steps.push({
        action: "eval",
        value: `(() => {
          const fn = (${probe});
          const state = typeof fn === "function" ? fn() : fn;
          const pair = (c) => Array.isArray(c) ? c : typeof c === "string" ? c.split(/[,;:]/).map(Number) : c && typeof c === "object" ? [c.row ?? c.r ?? c.y, c.col ?? c.c ?? c.x] : null;
          const mine = ((state && state.mineCells) || []).map(pair).filter((c) => c && c.length === 2)[0];
          if (!mine) return "FAIL:binding:no mineCells for flagMine";
          const cell = document.querySelector('.cell[data-row="' + mine[0] + '"][data-col="' + mine[1] + '"]');
          if (!cell) return "FAIL:binding:mine cell not found";
          cell.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2 }));
          return "OK";
        })()`,
        expectText: "OK",
      });
      continue;
    }
    if (action.do === "reset") {
      steps.push({ action: "click", selector });
      steps.push({
        action: "eval",
        value: `(() => {
          const overlay = !!document.querySelector('script[src="stage-end.js"]');
          if (!overlay) return "RESET";
          return sessionStorage.getItem("__cieReset") === "1" ? "RESET" : "NO_RESET";
        })()`,
        expectText: "RESET",
      });
      steps.push({ action: "reload" });
      continue;
    }
    if (action.do === "click") {
      steps.push({ action: "click", selector });
    } else if (action.do === "fill") {
      steps.push({ action: "fill", selector, value: action.value ?? "" });
    } else if (action.do === "press") {
      steps.push({
        action: "press",
        selector,
        key: action.keys?.[0] ?? action.value ?? "Enter",
      });
    } else {
      steps.push({
        action: "eval",
        value: `(() => { const el = document.querySelector(${JSON.stringify(
          selector,
        )}); if (!el) return "MISSING"; el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2 })); return "OK"; })()`,
        expectText: "OK",
      });
    }
  }
  return steps;
}

function probeScript(binding: SpecBinding, behavior: SpecBehavior): string {
  if (!binding.probe) throw new Error(`behavior ${behavior.id} needs binding.probe`);
  return `(() => {
    try {
      const probe = (${binding.probe});
      const value = typeof probe === "function" ? probe() : probe;
      return JSON.stringify({ value });
    } catch (error) {
      return "PROBE_ERROR:" + (error && error.message ? error.message : String(error));
    }
  })()`;
}

export function compileSpec(
  spec: Spec,
  binding: SpecBinding,
  behaviorId: string,
): SpecScenario {
  const behavior = behaviorFor(spec, behaviorId);
  const relations = behaviorRelations(behavior);
  const actions = behaviorActions(behavior);
  const refs = usedRefs(behavior);
  const observations = [
    ...new Map(
      [...behavior.given, ...relations]
        .flatMap(relationObservations)
        .map((observation) => [observationKey(observation), observation]),
    ).values(),
  ];
  const steps: BrowserCheckStep[] = [
    { action: "eval", value: l1Script(binding, refs), expectText: "PASS" },
  ];
  let baselineIndex: number | undefined;
  let probeIndex: number | undefined;
  let afterIndex: number | undefined;
  if (behavior.given.length > 0 || relations.length > 0) {
    baselineIndex = steps.length;
    steps.push({
      action: "eval",
      value: baselineScript(
        binding,
        observations,
        behavior.given,
        relations,
        actions.length > 0,
      ),
      expectText: "PASS",
    });
  }
  if (behavior.kind === "invariant" && behavior.control === "blank-dom") {
    steps.push({
      action: "eval",
      value: blankDomScript(binding, observations, relations),
      expectText: "PASS",
    });
  }
  steps.push(...actionSteps(binding, behavior));
  if (behavior.oracle && binding.probe) {
    probeIndex = steps.length;
    steps.push({ action: "eval", value: probeScript(binding, behavior) });
  }
  if (relations.length > 0) {
    afterIndex = steps.length;
    steps.push({
      action: "eval",
      value: afterScript(binding, observations, relations),
      expectText: "PASS",
    });
  }
  return {
    behaviorId,
    hash: specScenarioHash(spec, binding, behaviorId),
    steps,
    ...(baselineIndex !== undefined ? { baselineIndex } : {}),
    ...(probeIndex !== undefined ? { probeIndex } : {}),
    ...(afterIndex !== undefined ? { afterIndex } : {}),
  };
}

function failureKind(detail: string): "binding" | "harness" | "spec" | "effect" | "relation" | null {
  const match = detail.match(/FAIL:(binding|harness|spec|effect|relation):/);
  return match ? (match[1] as "binding" | "harness" | "spec" | "effect" | "relation") : null;
}

export interface VerifySpecOptions {
  spec: Spec;
  binding: SpecBinding;
  behaviorId: string;
  projectId?: string;
  rootPath?: string;
  path?: string;
  url?: string;
  /** Optional pre-change page for Target behaviors. */
  baselineUrl?: string;
  signal?: AbortSignal;
}

export async function verifySpec(options: VerifySpecOptions): Promise<SpecVerdict> {
  const behavior = behaviorFor(options.spec, options.behaviorId);
  if (behavior.kind === "target" && options.baselineUrl) {
    const baseline = await runSpecCheck({ ...options, baselineUrl: undefined }, options.baselineUrl);
    if (baseline.status === "pass") {
      return {
        ...baseline,
        status: "already_satisfied",
        evidence: [
          ...baseline.evidence,
          "Target was already satisfied at the pre-change baseline; no change ticket is needed.",
        ],
      };
    }
  }
  return runSpecCheck(options);
}

async function runSpecCheck(
  options: VerifySpecOptions,
  urlOverride?: string,
): Promise<SpecVerdict> {
  const behavior = behaviorFor(options.spec, options.behaviorId);
  const relations = behaviorRelations(behavior);
  const scenario = compileSpec(options.spec, options.binding, options.behaviorId);
  if (options.binding.specRev !== options.spec.rev) {
    return {
      scenario,
      status: "fail",
      layer: "C",
      blame: "spec",
      evidence: [
        `Binding specRev ${options.binding.specRev} does not match spec rev ${options.spec.rev}.`,
      ],
      fingerprint: scenario.hash,
    };
  }
  // A missing binding is a binder problem, not an app bug. Return a verdict
  // instead of throwing so partial bindings still gate the resolved refs.
  for (const ref of usedRefs(behavior)) {
    if (!options.binding.refs[ref]) {
      return {
        scenario,
        status: "fail",
        layer: "C",
        blame: "binding",
        evidence: [`Ref ${ref} is not bound to a DOM selector.`],
        fingerprint: scenario.hash,
      };
    }
  }
  // data-ref locators are a semantic contract: a ref named Hint must bind to
  // [data-ref="Hint"], never to another element that happens to exist.
  for (const ref of usedRefs(behavior)) {
    const locator = options.binding.refs[ref]?.locator ?? "";
    const name = dataRefName(locator);
    if (name && name !== ref) {
      return {
        scenario,
        status: "fail",
        layer: "C",
        blame: "spec",
        evidence: [
          `data-ref contract violated: ${ref} is bound to ${locator}, but the ref name must match the data-ref value.`,
        ],
        fingerprint: scenario.hash,
      };
    }
  }
  const result = await runBrowserCheck(
    options.projectId ?? "spec-verify",
    options.rootPath ?? process.cwd(),
    {
      path: options.path ?? "index.html",
      url: urlOverride ?? options.url,
      steps: scenario.steps,
      signal: options.signal,
    },
  );
  const evidence = [
    result.summary,
    ...result.steps.map(
      (step) =>
        `${step.ok ? "PASS" : "FAIL"} #${step.index} ${step.action}: ${step.detail}`,
    ),
    ...result.pageErrors.map((error) => `Page error: ${error}`),
    ...result.consoleErrors.map((error) => `Console error: ${error}`),
  ];
  if (result.pageErrors.length > 0 || result.consoleErrors.length > 0) {
    return {
      scenario,
      status: "fail",
      layer: "L0",
      blame: "app",
      evidence,
      fingerprint: scenario.hash,
    };
  }
  const l1 = result.steps[0];
  if (!l1?.ok) {
    return {
      scenario,
      status: "fail",
      layer: "L1",
      blame: "binding",
      evidence,
      fingerprint: scenario.hash,
    };
  }
  if (relations.length === 0 && !behavior.oracle) {
    return {
      scenario,
      status: "observed",
      layer: "L3",
      blame: "none",
      evidence,
      fingerprint: scenario.hash,
    };
  }
  const baseline =
    scenario.baselineIndex !== undefined ? result.steps[scenario.baselineIndex] : undefined;
  if (baseline && !baseline.ok) {
    const kind = failureKind(baseline.detail);
    if (kind === "harness") {
      return { scenario, status: "fail", layer: "C", blame: "harness", evidence, fingerprint: scenario.hash };
    }
    if (kind === "spec") {
      return { scenario, status: "fail", layer: "C", blame: "spec", evidence, fingerprint: scenario.hash };
    }
    if (kind === "binding") {
      return { scenario, status: "fail", layer: "L1", blame: "binding", evidence, fingerprint: scenario.hash };
    }
    return { scenario, status: "fail", layer: "L2", blame: "app", evidence, fingerprint: scenario.hash };
  }
  // Semantic controls (for example the invariant blank-DOM control) sit
  // between the baseline and the final relation check. A failure there is a
  // spec/harness problem, not a missing app behavior.
  for (let index = 2; index < result.steps.length - 1; index += 1) {
    const control = result.steps[index];
    if (control.ok) continue;
    const kind = failureKind(control.detail);
    if (kind === "spec") {
      return { scenario, status: "fail", layer: "C", blame: "spec", evidence, fingerprint: scenario.hash };
    }
    if (kind === "harness") {
      return { scenario, status: "fail", layer: "C", blame: "harness", evidence, fingerprint: scenario.hash };
    }
  }
  const after = scenario.afterIndex !== undefined ? result.steps[scenario.afterIndex] : undefined;
  if (after && !after.ok) {
    const kind = failureKind(after.detail);
    if (kind === "effect") {
      return { scenario, status: "fail", layer: "L2", blame: "app", evidence, fingerprint: scenario.hash };
    }
    if (kind === "relation") {
      return { scenario, status: "fail", layer: "L3", blame: "app", evidence, fingerprint: scenario.hash };
    }
    if (kind === "binding") {
      return { scenario, status: "fail", layer: "L1", blame: "binding", evidence, fingerprint: scenario.hash };
    }
    if (kind === "harness") {
      return { scenario, status: "fail", layer: "C", blame: "harness", evidence, fingerprint: scenario.hash };
    }
    if (kind === "spec") {
      return { scenario, status: "fail", layer: "C", blame: "spec", evidence, fingerprint: scenario.hash };
    }
    return { scenario, status: "fail", layer: "L3", blame: "app", evidence, fingerprint: scenario.hash };
  }
  if (
    behavior.oracle &&
    (scenario.probeIndex !== undefined ||
      Boolean(oracleProbeContract(behavior.oracle.name)))
  ) {
    if (scenario.probeIndex === undefined) {
      return {
        scenario,
        status: "fail",
        layer: "C",
        blame: "harness",
        evidence: [...evidence, "Oracle behavior compiled without a probe step."],
        fingerprint: scenario.hash,
      };
    }
    const probeStep = result.steps[scenario.probeIndex];
    if (!probeStep?.ok || probeStep.data === undefined) {
      return {
        scenario,
        status: "fail",
        layer: "C",
        blame: "harness",
        evidence: [...evidence, "Oracle probe did not return a value."],
        fingerprint: scenario.hash,
      };
    }
    let payload: unknown = probeStep.data;
    if (typeof payload === "string") {
      if (payload.startsWith("PROBE_ERROR:")) {
        return {
          scenario,
          status: "fail",
          layer: "C",
          blame: "harness",
          evidence: [...evidence, `Probe failed: ${payload.slice(0, 300)}`],
          fingerprint: scenario.hash,
        };
      }
      try {
        payload = JSON.parse(payload);
      } catch {
        return {
          scenario,
          status: "fail",
          layer: "C",
          blame: "harness",
          evidence: [...evidence, "Probe result is not JSON."],
          fingerprint: scenario.hash,
        };
      }
    }
    const value =
      payload && typeof payload === "object" && "value" in (payload as Record<string, unknown>)
        ? (payload as Record<string, unknown>).value
        : payload;
    const oracleId = behavior.oracle.id ?? behavior.id;
    const oracleInput =
      value && typeof value === "object" && oracleId in (value as Record<string, unknown>)
        ? (value as Record<string, unknown>)[oracleId]
        : value;
    const inputError = validateOracleInput(behavior.oracle.name, oracleInput);
    if (inputError) {
      return {
        scenario,
        status: "fail",
        layer: "C",
        blame: "harness",
        evidence: [...evidence, `Probe shape error: ${inputError}`],
        fingerprint: scenario.hash,
      };
    }
    let run;
    try {
      run = runOracle(behavior.oracle.name, oracleInput);
    } catch (error) {
      return {
        scenario,
        status: "fail",
        layer: "C",
        blame: "oracle",
        evidence: [
          ...evidence,
          `Oracle ${behavior.oracle.name} could not run: ${
            error instanceof Error ? error.message : String(error)
          }`,
        ],
        fingerprint: scenario.hash,
      };
    }
    const expected = behavior.oracle.expect ?? "ok";
    const actual = run.ok ? "ok" : "fail";
    const expectedStatus =
      expected === "lost" || expected === "won" || expected === "playing";
    const status = (run.result as Record<string, unknown> | undefined)?.status;
    const matched = expectedStatus
      ? run.ok && status === expected
      : actual === expected;
    evidence.push(
      `Oracle ${behavior.oracle.name} (${oracleId}): ${actual}${
        expectedStatus ? ` · status ${String(status)}` : ""
      }${expectedStatus ? ` (need ${expected})` : ""} · ${JSON.stringify(run.result).slice(0, 600)}`,
    );
    if (!matched) {
      return {
        scenario,
        status: "fail",
        layer: "L3",
        blame: "app",
        evidence,
        fingerprint: scenario.hash,
      };
    }
  }
  return {
    scenario,
    status: "pass",
    layer: "L3",
    blame: "none",
    evidence,
    fingerprint: scenario.hash,
  };
}


export interface VerifySpecAllOptions extends Omit<VerifySpecOptions, "behaviorId"> {
  checklistIds: string[];
}

/** Run every core behavior and map the results back to checklist items. */
export async function verifySpecAll(
  options: VerifySpecAllOptions,
): Promise<{ summary: SpecCoverageSummary; verdicts: SpecVerdict[] }> {
  const behaviors = options.spec.behaviors.filter((behavior) => behavior.tier === "core");
  const verdicts: SpecVerdict[] = [];
  for (const behavior of behaviors) {
    const verifyOnce = () =>
      verifySpec({
        spec: options.spec,
        binding: options.binding,
        behaviorId: behavior.id,
        projectId: options.projectId,
        rootPath: options.rootPath,
        path: options.path,
        url: options.url,
        baselineUrl: options.baselineUrl,
        signal: options.signal,
      });
    // A navigation/timeout failure is infrastructure, not an app assertion.
    // Retry once so a transient browser error cannot fail a correct stage.
    let verdict: SpecVerdict;
    try {
      verdict = await verifyOnce();
    } catch (error) {
      if (options.signal?.aborted) throw error;
      verdict = await verifyOnce();
    }
    verdicts.push(verdict);
  }
  const items = options.checklistIds.map((id) => {
    const covering = behaviors.filter((behavior) => behavior.covers?.includes(id));
    if (covering.length === 0) {
      return { id, status: "missing" as const, behaviors: [] };
    }
    const itemVerdicts = verdicts.filter((verdict) =>
      covering.some((behavior) => behavior.id === verdict.scenario.behaviorId),
    );
    const fail = itemVerdicts.find((verdict) => verdict.status === "fail");
    if (fail) {
      const reason = fail.evidence
        .filter((line) => /Oracle|Probe|FAIL|failed/i.test(line))
        .slice(-1)[0];
      return {
        id,
        status: "fail" as const,
        behaviors: covering.map((behavior) => behavior.id),
        blame: fail.blame,
        ...(reason ? { reason } : {}),
      };
    }
    const observed = itemVerdicts.find((verdict) => verdict.status === "observed");
    if (observed) {
      return {
        id,
        status: "observed" as const,
        behaviors: covering.map((behavior) => behavior.id),
      };
    }
    return {
      id,
      status: "pass" as const,
      behaviors: covering.map((behavior) => behavior.id),
    };
  });
  const missing = items.filter((item) => item.status === "missing").map((item) => item.id);
  const failed = items.filter((item) => item.status === "fail").map((item) => item.id);
  const observed = items.filter((item) => item.status === "observed").map((item) => item.id);
  const oracleIds = new Set(
    behaviors.filter((behavior) => behavior.oracle).map((behavior) => behavior.id),
  );
  const oracleFailed = verdicts.some(
    (verdict) => oracleIds.has(verdict.scenario.behaviorId) && verdict.status === "fail",
  );
  return {
    summary: {
      complete:
        options.checklistIds.length > 0 &&
        items.every((item) => item.status === "pass") &&
        !oracleFailed,
      items,
      missing,
      failed,
      observed,
      oracleFailed,
    },
    verdicts,
  };
}
