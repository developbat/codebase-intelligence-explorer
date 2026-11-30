import type { Spec, SpecBehavior, SpecRelation } from "../../../shared/spec";
import type { ChecklistItem } from "./goalAtoms";

const COLORS: Record<string, string> = {
  kirmizi: "red",
  kırmızı: "red",
  red: "red",
  mavi: "blue",
  blue: "blue",
  yesil: "green",
  yeşil: "green",
  green: "green",
  siyah: "black",
  black: "black",
  beyaz: "white",
  white: "white",
  sari: "yellow",
  sarı: "yellow",
  yellow: "yellow",
  turuncu: "orange",
  orange: "orange",
  mor: "purple",
  purple: "purple",
  gri: "gray",
  gray: "gray",
  grey: "gray",
  pembe: "pink",
  pink: "pink",
};

function normalize(value: string): string {
  return value
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function quotedLiterals(value: string): string[] {
  const literals: string[] = [];
  // A quote must start after whitespace/punctuation and end before
  // whitespace/punctuation. This keeps Turkish apostrophes such as
  // "index.html'de" from opening a literal and swallowing the next clause.
  const pattern = /(?:^|[\s:;,(])['"`“]([^'"`“”]{1,120})['"`”](?=$|[\s.,;:!?)\]])/g;
  for (const match of value.matchAll(pattern)) {
    const literal = match[1]?.trim();
    if (literal) literals.push(literal);
  }
  return literals;
}

function colorLiteral(value: string): string | null {
  const normalized = normalize(value);
  for (const [word, css] of Object.entries(COLORS)) {
    // Turkish suffixes attach to color words (kırmızıya, maviye); a trailing
    // word boundary would miss them.
    if (new RegExp(`\\b${word}`, "i").test(normalized)) return css;
  }
  const explicit = value.match(/(?:rgba?\([^)]+\)|#[0-9a-f]{6}\b|#[0-9a-f]{3}\b)/i);
  return explicit?.[0] ?? null;
}

interface SkeletonTarget {
  ref: string;
}

/** Only stable, explicit targets: data-ref, #id, an element tag or .class. */
function targetFor(value: string, colorContext: boolean): SkeletonTarget | null {
  const dataRef = value.match(/data-ref=["']([^"']+)["']/i);
  if (dataRef?.[1]) return { ref: dataRef[1] };
  for (const match of value.matchAll(/#([A-Za-z_][\w-]*)/g)) {
    const id = match[1]!;
    if (colorContext && /^[0-9a-f]{3,8}$/i.test(id)) continue;
    return { ref: id };
  }
  const tag = normalize(value).match(
    /\b(h[1-6]|button|input|canvas|table|ul|ol|nav|header|footer|main|section)\b/,
  );
  if (tag?.[1]) return { ref: tag[1] };
  const klass = value.match(/\.([A-Za-z_][\w-]*)/);
  if (
    klass?.[1] &&
    !/^__/.test(klass[1]) &&
    !/^(?:py|js|mjs|cjs|ts|tsx|jsx|html?|css|scss|json|md|txt|ya?ml|toml|lock)$/i.test(klass[1])
  ) {
    return { ref: klass[1] };
  }
  return null;
}

const INTERACTION_CUE =
  /(tıkla|tikla|tıklan|tiklan|bas|press|click|fill|doldur|seç|sec|select|hover|üzerine\s+gel|uzerine\s+gel|drag|sürükle|surukle|tuş|tus|keydown|keypress)/i;

function splitSegments(value: string): string[] {
  const segments: string[] = [];
  let current = "";
  let quote: string | null = null;
  let depth = 0;
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index]!;
    if (quote) {
      current += char;
      if (char === quote) quote = null;
      continue;
    }
    if (char === "'" && index > 0 && /[\p{L}\p{N}]/u.test(value[index - 1]!)) {
      // Turkish apostrophes such as index.html'de are word characters, not
      // quote delimiters.
      current += char;
      continue;
    }
    if (char === "'" || char === '"' || char === "`" || char === "“" || char === "‘") {
      quote = char;
      current += char;
      continue;
    }
    if (char === "(" || char === "[") depth += 1;
    if (char === ")" || char === "]") depth = Math.max(0, depth - 1);
    if (depth === 0 && (char === "," || char === ";")) {
      segments.push(current);
      current = "";
      continue;
    }
    if (depth === 0 && /\s/.test(char)) {
      const rest = value.slice(index);
      const conjunction = rest.match(/^\s+(?:ve|and)\s+/i);
      if (conjunction) {
        segments.push(current);
        current = "";
        index += conjunction[0].length - 1;
        continue;
      }
    }
    current += char;
  }
  segments.push(current);
  return segments.map((segment) => segment.trim()).filter(Boolean);
}

function relationFromText(text: string): { target: SkeletonTarget; relation: SpecRelation } | null {
  // A literal that appears only after an interaction is not a static target.
  // Leave it to the interaction spec writer instead of failing the app on load.
  if (INTERACTION_CUE.test(normalize(text))) return null;
  const color = colorLiteral(text);
  const colorContext =
    Boolean(color) &&
    /(renk|reng|color|background|arka\s?plan|yap|make|olsun|become)/i.test(normalize(text));
  const target = targetFor(text, colorContext);
  if (!target) return null;

  if (colorContext && color) {
    return {
      target,
      relation: {
        op: "eq",
        left: { read: "style", ref: target.ref, name: "color" },
        right: { literal: color, source: "user" },
      },
    };
  }

  const literal = quotedLiterals(text)[0];
  if (literal) {
    return {
      target,
      relation: {
        op: "eq",
        left: { read: "text", ref: target.ref },
        right: { literal, source: "user" },
      },
    };
  }

  if (/(görünür|gorunur|visible)/i.test(text)) {
    return {
      target,
      relation: {
        op: "eq",
        left: { read: "visible", ref: target.ref },
        right: { literal: true, source: "user" },
      },
    };
  }

  if (/(ekle|oluştur|olustur|add|create|insert)/i.test(text)) {
    return {
      target,
      relation: {
        op: "eq",
        left: { read: "exists", ref: target.ref },
        right: { literal: true, source: "user" },
      },
    };
  }

  return null;
}

const INITIAL_STATE_CUE =
  /(ilk|initial|yüklen|yuklen|açıldı|acildi|önce|once|başlangıç|baslangic|before|okunur)/i;

function staticRelations(value: string): SpecRelation[] {
  const relations: SpecRelation[] = [];
  const seen = new Set<string>();
  let sawInteraction = false;
  for (const segment of splitSegments(value)) {
    if (INTERACTION_CUE.test(normalize(segment))) {
      sawInteraction = true;
      continue;
    }
    // After an interaction clause, later segments are effects unless they
    // explicitly describe the initial state.
    if (sawInteraction && !INITIAL_STATE_CUE.test(normalize(segment))) continue;
    const derived = relationFromText(segment);
    if (!derived) continue;
    const key = JSON.stringify(derived.relation);
    if (seen.has(key)) continue;
    seen.add(key);
    relations.push(derived.relation);
  }
  return relations;
}

function relationsFor(item: ChecklistItem): SpecRelation[] {
  // Prefer the title: acceptance text often mentions preserving an unrelated
  // click behavior, which must not turn a static title clause into an
  // unresolved interaction.
  const fromTitle = staticRelations(item.title);
  if (fromTitle.length > 0) return fromTitle;
  return staticRelations(item.acceptance);
}

export interface SpecSkeleton {
  spec: Spec;
  covered: string[];
  unresolved: string[];
}

/**
 * Deterministic spec skeleton. It covers only checklist items with an explicit
 * target (data-ref/#id/tag/class) and an explicit user value (quoted text,
 * named color, visibility or existence). Everything else is left to the model
 * and then to browser_check; the skeleton never invents a literal.
 */
export function buildSpecSkeleton(
  checklist: ChecklistItem[],
  options: { id?: string } = {},
): SpecSkeleton {
  const behaviors: SpecBehavior[] = [];
  const covered: string[] = [];
  const unresolved: string[] = [];
  for (const item of checklist) {
    const derived = relationsFor(item);
    if (derived.length === 0) {
      unresolved.push(item.id);
      continue;
    }
    behaviors.push({
      id: `b${behaviors.length + 1}`,
      text: item.title,
      tier: "core",
      kind: "target",
      covers: [item.id],
      given: [],
      when: [],
      then: [],
      to: derived,
      provenance: "user",
    });
    covered.push(item.id);
  }
  return {
    spec: {
      id: options.id ?? "goal-skeleton",
      rev: 1,
      behaviors,
      preserve: [],
      oracles: [],
    },
    covered,
    unresolved,
  };
}

/**
 * The deterministic skeleton owns its items. Model behaviors may add only the
 * items the skeleton could not derive, and their covers are narrowed so a
 * model cannot overwrite a deterministic assertion.
 */
export function mergeSpecSkeletons(
  skeleton: Spec,
  model: Spec,
  checklistIds?: string[],
): Spec {
  if (skeleton.behaviors.length === 0) return model;
  if (model.behaviors.length === 0) return skeleton;
  const allowed = checklistIds ? new Set(checklistIds) : null;
  const covered = new Set(skeleton.behaviors.flatMap((behavior) => behavior.covers ?? []));
  const extra: SpecBehavior[] = [];
  for (const behavior of model.behaviors) {
    const covers = (behavior.covers ?? []).filter(
      (id) => (!allowed || allowed.has(id)) && !covered.has(id),
    );
    if (covers.length === 0) continue;
    for (const id of covers) covered.add(id);
    extra.push({ ...behavior, covers });
  }
  const behaviors = [...skeleton.behaviors, ...extra].map((behavior, index) => ({
    ...behavior,
    id: `b${index + 1}`,
  }));
  return { ...skeleton, behaviors };
}
