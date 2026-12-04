import assert from "node:assert/strict";
import test from "node:test";

import { isProviderDeliveryFailure } from "../../web/src/lib/chatErrors";

test("provider delivery failures are recognized", () => {
  assert.equal(
    isProviderDeliveryFailure("OpenRouter error 429: Provider returned error"),
    true,
  );
  assert.equal(isProviderDeliveryFailure("Rate limit exceeded"), true);
  assert.equal(isProviderDeliveryFailure("fetch failed"), true);
  assert.equal(isProviderDeliveryFailure("model_not_found"), true);
});

test("regular agent and code errors keep the sent message", () => {
  assert.equal(isProviderDeliveryFailure("Syntax error in src/app.ts"), false);
  assert.equal(isProviderDeliveryFailure("Task verification failed"), false);
  assert.equal(isProviderDeliveryFailure(""), false);
  assert.equal(isProviderDeliveryFailure(null), false);
});
