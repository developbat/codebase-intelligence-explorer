import assert from "node:assert/strict";
import test from "node:test";

import { cosineSimilarity } from "./ai/embeddings";

test("cosine similarity ranks aligned embeddings higher", () => {
  assert.equal(cosineSimilarity([1, 0], [1, 0]), 1);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
  assert.ok(cosineSimilarity([1, 2], [1, 1]) > cosineSimilarity([1, 2], [-1, -1]));
});

test("handles empty and zero vectors", () => {
  assert.equal(cosineSimilarity([], []), 0);
  assert.equal(cosineSimilarity([0, 0], [1, 1]), 0);
});
