import crypto from "node:crypto";

const OLLAMA_BASE = process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434";

interface EmbeddingCacheEntry {
  at: number;
  vector: number[];
}

const cache = new Map<string, EmbeddingCacheEntry>();
const MAX_CACHE = 800;
let detectedModel: string | null | undefined;
let modelCheckedAt = 0;

function cacheKey(model: string, text: string): string {
  return `${model}:${crypto.createHash("sha1").update(text).digest("hex")}`;
}

async function detectModel(): Promise<string | null> {
  const now = Date.now();
  if (detectedModel !== undefined && now - modelCheckedAt < 60_000) return detectedModel;
  modelCheckedAt = now;
  const explicit = process.env.CIE_EMBED_MODEL?.trim();
  if (explicit) {
    detectedModel = explicit;
    return explicit;
  }
  try {
    const response = await fetch(`${OLLAMA_BASE}/api/tags`, {
      signal: AbortSignal.timeout(1_200),
    });
    if (!response.ok) {
      detectedModel = null;
      return null;
    }
    const payload = (await response.json()) as { models?: { name?: string }[] };
    const names = (payload.models ?? []).map((model) => model.name ?? "").filter(Boolean);
    detectedModel =
      names.find((name) => /(?:embed|nomic|bge|e5|gte|minilm)/i.test(name)) ?? null;
    return detectedModel;
  } catch {
    detectedModel = null;
    return null;
  }
}

async function embedWithOllama(model: string, texts: string[]): Promise<number[][] | null> {
  try {
    const response = await fetch(`${OLLAMA_BASE}/api/embed`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ model, input: texts }),
      signal: AbortSignal.timeout(4_500),
    });
    if (response.ok) {
      const payload = (await response.json()) as { embeddings?: number[][] };
      if (Array.isArray(payload.embeddings) && payload.embeddings.length === texts.length) {
        return payload.embeddings;
      }
    }
  } catch {
    // Try the older per-text endpoint below.
  }
  // Older Ollama releases expose /api/embeddings for one prompt at a time.
  const vectors: number[][] = [];
  for (const text of texts.slice(0, 60)) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const response = await fetch(`${OLLAMA_BASE}/api/embeddings`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ model, prompt: text }),
        signal: AbortSignal.timeout(4_500),
      });
      if (!response.ok) return null;
      // eslint-disable-next-line no-await-in-loop
      const payload = (await response.json()) as { embedding?: number[] };
      if (!Array.isArray(payload.embedding)) return null;
      vectors.push(payload.embedding);
    } catch {
      return null;
    }
  }
  return vectors.length === texts.length ? vectors : null;
}

/** Real local embeddings through Ollama; returns null when no embedding model is available. */
export async function embedTexts(texts: string[]): Promise<number[][] | null> {
  if (texts.length === 0) return [];
  const model = await detectModel();
  if (!model) return null;
  const start = Date.now();
  const missing: { index: number; text: string }[] = [];
  const vectors: (number[] | null)[] = [];
  texts.forEach((text, index) => {
    const hit = cache.get(cacheKey(model, text));
    if (hit && start - hit.at < 10 * 60_000) {
      vectors[index] = hit.vector;
    } else {
      vectors[index] = null;
      missing.push({ index, text });
    }
  });
  if (missing.length > 0) {
    const fresh = await embedWithOllama(
      model,
      missing.slice(0, 60).map((item) => item.text),
    );
    if (!fresh) return null;
    for (let index = 0; index < missing.length && index < fresh.length; index += 1) {
      const entry = missing[index];
      vectors[entry.index] = fresh[index];
      cache.set(cacheKey(model, entry.text), { at: start, vector: fresh[index] });
    }
  }
  if (cache.size > MAX_CACHE) {
    const oldest = [...cache.entries()].sort((left, right) => left[1].at - right[1].at)[0];
    if (oldest) cache.delete(oldest[0]);
  }
  if (vectors.some((vector) => !vector)) return null;
  return vectors as number[][];
}

export function cosineSimilarity(left: number[], right: number[]): number {
  const size = Math.min(left.length, right.length);
  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;
  for (let index = 0; index < size; index += 1) {
    dot += left[index] * right[index];
    leftNorm += left[index] * left[index];
    rightNorm += right[index] * right[index];
  }
  if (leftNorm === 0 || rightNorm === 0) return 0;
  return dot / Math.sqrt(leftNorm * rightNorm);
}

export function resetEmbeddingCache(): void {
  cache.clear();
  detectedModel = undefined;
  modelCheckedAt = 0;
}
