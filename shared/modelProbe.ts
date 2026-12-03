export interface ModelProbeResult {
  provider: string;
  model: string;
  /** True when the model returned the expected JSON object. */
  jsonOk: boolean;
  latencyMs: number;
  checkedAt: string;
  /** Short raw sample, useful when a model returns prose or malformed JSON. */
  sample?: string;
  error?: string;
}

export type ModelProbeMap = Record<string, ModelProbeResult>;

export function modelProbeKey(provider: string, model: string): string {
  return `${provider}::${model}`;
}
