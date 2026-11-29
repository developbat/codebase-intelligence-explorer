import assert from "node:assert/strict";
import test from "node:test";
import { SPEC_SCENARIOS } from "./specLibrary";

test("hand-written spec library fixtures are structurally valid", () => {
  const names = Object.keys(SPEC_SCENARIOS);
  assert.deepEqual(names.sort(), [
    "chess",
    "minesweeper",
    "minesweeper-bad-binding",
    "minesweeper-vacuous",
    "sudoku",
  ]);
  for (const [name, fixture] of Object.entries(SPEC_SCENARIOS)) {
    assert.equal(fixture.binding.specRev, fixture.spec.rev, name);
    assert.ok(fixture.spec.behaviors.length > 0, name);
    for (const behavior of fixture.spec.behaviors) {
      assert.ok(behavior.then.length > 0, `${name}: ${behavior.id} needs then`);
      assert.ok(behavior.when.length > 0, `${name}: ${behavior.id} needs when`);
    }
    for (const ref of Object.values(fixture.binding.refs)) {
      assert.ok(ref.locator.length > 0, name);
      assert.ok(!/[#.\[\]>+~:\s]/.test(ref.locator) === false, name);
    }
  }
});
