import assert from "node:assert/strict";
import test from "node:test";
import { renderPlannedWorkAnswer, renderRecentWorkAnswer } from "./ai/workState";

test("recent-work answer reports the latest task, including blocked attempts", () => {
  const history = [
    {
      goal: "duvarları patlat",
      status: "failed",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:10:00.000Z",
      tasks: [
        {
          id: "task-1",
          title: "Build: duvarları patlat",
          detail: "",
          status: "blocked",
          effort: "standard",
          role: "main",
          dependsOn: [],
          attempts: 2,
          changedFiles: ["game.js"],
          commands: [],
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:10:00.000Z",
          resultSummary: "Token cap reached after the verification gate.",
        },
      ],
    },
  ] as never;
  const answer = renderRecentWorkAnswer(null, history, "tr");
  assert.match(answer, /Son görev/);
  assert.match(answer, /duvarları patlat/);
  assert.match(answer, /game\.js/);
  assert.match(answer, /blocked/);
});

test("planned-work answer lists remaining tasks and completed state", () => {
  const queue = {
    goal: "planlanan iş varmı?",
    status: "running",
    tasks: [
      {
        id: "task-1",
        title: "Bekleyen görev",
        detail: "",
        status: "pending",
        effort: "standard",
        role: "main",
        dependsOn: [],
        attempts: 0,
        changedFiles: [],
        commands: [],
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      {
        id: "task-2",
        title: "Devam eden görev",
        detail: "",
        status: "in_progress",
        effort: "standard",
        role: "main",
        dependsOn: [],
        attempts: 1,
        changedFiles: [],
        commands: [],
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      {
        id: "task-3",
        title: "Biten görev",
        detail: "",
        status: "done",
        effort: "standard",
        role: "main",
        dependsOn: [],
        attempts: 1,
        changedFiles: [],
        commands: [],
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ],
  } as never;
  const answer = renderPlannedWorkAnswer(queue, [], "tr");
  assert.match(answer, /Aktif planlanan iş/);
  assert.match(answer, /bekliyor/);
  assert.match(answer, /devam ediyor/);
  const done = renderPlannedWorkAnswer(
    { ...(queue as object), status: "completed", tasks: [(queue as never as { tasks: never[] }).tasks[2]] } as never,
    [],
    "tr",
  );
  assert.match(done, /yok/);
  assert.match(done, /tamamlandı/);
});
