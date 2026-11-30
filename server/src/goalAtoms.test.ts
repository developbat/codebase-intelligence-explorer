import assert from "node:assert/strict";
import test from "node:test";
import type { ProjectTask } from "../../shared/tasks";
import { checklistForGoal, checklistItemsMissingFiles, extractGoalAtoms } from "./ai/goalAtoms";

function task(patch: Partial<ProjectTask> & Pick<ProjectTask, "id" | "title">): ProjectTask {
  return {
    detail: patch.title,
    acceptance: "The change works.",
    status: "pending",
    effort: "standard",
    role: "main",
    dependsOn: [],
    attempts: 0,
    changedFiles: [],
    commands: [],
    createdAt: "2026-11-30T00:00:00.000Z",
    updatedAt: "2026-11-30T00:00:00.000Z",
    ...patch,
  };
}

const GOAL = `Üç ayrı değişiklik yap:
1) styles.css içinde h1 rengini kırmızı yap.
2) index.html içindeki #hint metnini 'Hazır' yap.
3) #go düğmesinin metnini 'Git' yap.`;

test("explicit numbered clauses become goal atoms", () => {
  const atoms = extractGoalAtoms(GOAL);
  assert.equal(atoms.length, 3);
  assert.match(atoms[0]!, /h1 rengini kırmızı/);
  assert.match(atoms[1]!, /#hint/);
  assert.match(atoms[2]!, /#go/);
});

test("a single request is not split into pseudo-atoms", () => {
  assert.deepEqual(extractGoalAtoms("Add a dark mode toggle to the settings page."), []);
});

test("semicolon-separated changes are atoms", () => {
  const atoms = extractGoalAtoms(
    "h1 rengini kırmızı yap; #hint metnini 'Hazır' yap; #go metnini 'Git' yap.",
  );
  assert.equal(atoms.length, 3);
});

test("a task that swallows two clauses is split in the checklist", () => {
  const tasks = [
    task({ id: "task-1", title: "h1 rengini kırmızı yap", detail: "styles.css h1 rengini kırmızı yap." }),
    task({
      id: "task-2",
      title: "hint ve düğme metnini güncelle",
      detail: "index.html #hint metnini 'Hazır' yap ve #go metnini 'Git' yap.",
    }),
  ];
  const checklist = checklistForGoal(tasks, GOAL);
  assert.equal(checklist.length, 3);
  assert.deepEqual(
    checklist.map((item) => item.id),
    ["task-1", "task-2-a1", "task-2-a2"],
  );
  assert.match(checklist[1]!.title, /#hint/);
  assert.match(checklist[2]!.title, /#go/);
});

test("a repeated follow-up task and a verify-only task do not add checklist items", () => {
  const tasks = [
    task({ id: "task-1", title: "h1 rengini kırmızı yap" }),
    task({ id: "task-2", title: "hint ve düğme metnini güncelle", detail: "index.html #hint 'Hazır', #go 'Git'." }),
    task({ id: "task-3", title: "#go düğmesinin metnini 'Git' yap", action: "verify", verificationOnly: true }),
  ];
  const checklist = checklistForGoal(tasks, GOAL);
  assert.deepEqual(
    checklist.map((item) => item.id),
    ["task-1", "task-2-a1", "task-2-a2"],
  );
});

test("an unowned tag in task detail does not keep a duplicate clause", () => {
  const tasks = [
    task({ id: "task-1", title: "h1 rengini kırmızı yap ve #go 'Git' yap", detail: "styles.css h1; <button id=\"go\">Git</button>" }),
    task({ id: "task-2", title: "#hint 'Hazır' yap" }),
    task({
      id: "task-3",
      title: "#go düğmesinin metnini 'Git' yap",
      detail: "index.html:3 satırındaki <button id=\"go\"> etiketini Git yap.",
    }),
  ];
  const checklist = checklistForGoal(tasks, GOAL);
  assert.deepEqual(
    checklist.map((item) => item.id),
    ["task-1-a1", "task-1-a2", "task-2"],
  );
});

test("checklist file coverage catches an unimplemented test clause", () => {
  const checklist = [
    { id: "task-1", title: "app.py içine /health ekle", acceptance: "" },
    { id: "task-2", title: "test_app.py içine /health testi ekle", acceptance: "" },
  ];
  const missing = checklistItemsMissingFiles(
    checklist,
    ["app.py"],
    ["app.py", "test_app.py", "templates/index.html"],
  );
  assert.deepEqual(missing.map((item) => item.id), ["task-2"]);
  assert.deepEqual(
    checklistItemsMissingFiles(checklist, ["app.py", "test_app.py"], ["app.py", "test_app.py"]),
    [],
  );
});
