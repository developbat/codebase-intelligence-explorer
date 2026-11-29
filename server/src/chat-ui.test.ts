import assert from "node:assert/strict";
import test from "node:test";
import { buildClarificationSubmission } from "../../web/src/components/chatClarification";

test("clarification choices reuse the original user bubble", () => {
  const result = buildClarificationSubmission(
    "kedilerin şekilleri aynı olsun",
    "Şekil aynı kalsın, takım rengi korunsun.",
  );
  assert.equal(result.appendUser, false);
  assert.equal(result.skipClarify, true);
  assert.equal(
    result.instruction,
    "kedilerin şekilleri aynı olsun\n\nŞekil aynı kalsın, takım rengi korunsun.",
  );
});

test("send as written does not append a second user bubble", () => {
  const result = buildClarificationSubmission("aynen gönder");
  assert.equal(result.instruction, "aynen gönder");
  assert.equal(result.appendUser, false);
  assert.equal(result.skipClarify, true);
});
