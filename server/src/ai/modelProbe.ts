import fs from "node:fs/promises";
import path from "node:path";

import type { ModelProbeMap, ModelProbeResult } from "../../../shared/modelProbe";
import { modelProbeKey } from "../../../shared/modelProbe";
import type { AiProviderId } from "../../../shared/ai";
import { getDataDir } from "../store";
import { chat } from "./providers";
import { resolveProvider } from "./settings";

interface ProbeFile {
  version: 1;
  updatedAt: string;
  models: ModelProbeMap;
}

function probePath(): string {
  return path.join(getDataDir(), "model-probes.json");
}

function emptyFile(): ProbeFile {
  return { version: 1, updatedAt: new Date().toISOString(), models: {} };
}

async function readProbes(): Promise<ProbeFile> {
  try {
    const parsed = JSON.parse(await fs.readFile(probePath(), "utf8")) as ProbeFile;
    return {
      version: 1,
      updatedAt: parsed.updatedAt ?? new Date().toISOString(),
      models: parsed.models && typeof parsed.models === "object" ? parsed.models : {},
    };
  } catch {
    return emptyFile();
  }
}

async function writeProbes(file: ProbeFile): Promise<void> {
  const target = probePath();
  await fs.mkdir(path.dirname(target), { recursive: true, mode: 0o700 });
  const temp = `${target}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(temp, JSON.stringify(file, null, 2), { encoding: "utf8", mode: 0o600 });
  await fs.rename(temp, target);
}

/**
 * Accept a clean object or an object wrapped in a markdown fence/prose.
 * The provider probe deliberately stays stricter than normal agent output:
 * we only need to know whether the model can produce a parseable object.
 */
export function parseProbePayload(text: string): Record<string, unknown> | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const candidates = [trimmed, unfenced];
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start >= 0 && end > start) candidates.push(trimmed.slice(start, end + 1));
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // try the next candidate
    }
  }
  return null;
}

export async function getModelProbes(): Promise<ModelProbeMap> {
  return (await readProbes()).models;
}

export async function probeModel(
  provider: AiProviderId,
  model?: string,
): Promise<ModelProbeResult> {
  const config = await resolveProvider(provider, model);
  const started = Date.now();
  const checkedAt = new Date().toISOString();
  try {
    const text = await chat(
      config,
      [
        {
          role: "system",
          content:
            "You are a JSON compatibility probe. Return only one JSON object. Do not use markdown fences or prose.",
        },
        {
          role: "user",
          content: 'Return exactly this object: {"ok":true,"probe":"json"}',
        },
      ],
      { maxTokens: 48, temperature: 0, timeoutMs: 30_000, responseFormat: "json" },
    );
    const parsed = parseProbePayload(text);
    const jsonOk = parsed?.ok === true;
    const result: ModelProbeResult = {
      provider: config.id,
      model: config.model,
      jsonOk,
      latencyMs: Date.now() - started,
      checkedAt,
      sample: text.trim().slice(0, 180),
      ...(jsonOk ? {} : { error: "The model did not return the expected JSON object." }),
    };
    await saveProbe(result);
    return result;
  } catch (error) {
    const result: ModelProbeResult = {
      provider: config.id,
      model: config.model,
      jsonOk: false,
      latencyMs: Date.now() - started,
      checkedAt,
      error: error instanceof Error ? error.message : "Model probe failed.",
    };
    await saveProbe(result);
    return result;
  }
}

async function saveProbe(result: ModelProbeResult): Promise<void> {
  const file = await readProbes();
  file.models[modelProbeKey(result.provider, result.model)] = result;
  file.updatedAt = result.checkedAt;
  await writeProbes(file);
}
