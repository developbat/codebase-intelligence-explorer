import assert from "node:assert/strict";
import test from "node:test";
import {
  isPlannedWorkQuestion,
  isPureRecentWorkQuestion,
  isRecentWorkQuestion,
  renderPlannedWorkAnswer,
  renderRecentWorkAnswer,
} from "./ai/workState";

test("recent-work questions are recognized in Turkish and English", () => {
  assert.equal(isRecentWorkQuestion("son ne yaptık?"), true);
  assert.equal(isRecentWorkQuestion("neler değişti, son durum ne?"), true);
  assert.equal(isRecentWorkQuestion("what did we do last?"), true);
  assert.equal(isRecentWorkQuestion("summarize the recent work"), true);
});

test("recent-work detection uses the normalized intent when the wording is indirect", () => {
  assert.equal(
    isRecentWorkQuestion("devam?", {
      normalizedRequest: "Summarize what was last changed in the game.",
      behaviors: [
        {
          id: "b1",
          action: "other",
          surface: "other",
          target: "recent work summary",
          details: "",
          acceptance: "",
        },
      ],
    }),
    true,
  );
});

test("normal project questions are not treated as recent-work summaries", () => {
  assert.equal(isRecentWorkQuestion("maze nasıl çalışıyor?"), false);
  assert.equal(isRecentWorkQuestion("how does the wall-breaking code work?"), false);
  assert.equal(isRecentWorkQuestion("bu projede kaç dosya var?"), false);
});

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

test("only a pure work-summary question takes the zero-model path", () => {
  assert.equal(isPureRecentWorkQuestion("son ne yaptık?"), true);
  assert.equal(isPureRecentWorkQuestion("what did we do last?"), true);
  assert.equal(isPureRecentWorkQuestion("son ne yaptık? şimdi duvar ekle"), false);
  assert.equal(isPureRecentWorkQuestion("how does the maze work?"), false);
});

test("planned-work questions use the zero-model record path", () => {
  assert.equal(isPlannedWorkQuestion("planlanan iş varmı?"), true);
  assert.equal(isPlannedWorkQuestion("planlanan işleri göster"), true);
  assert.equal(isPlannedWorkQuestion("ne kaldı?"), true);
  assert.equal(isPlannedWorkQuestion("what is left?"), true);
  assert.equal(isPlannedWorkQuestion("planlanan işleri uygula"), false);
  assert.equal(isPureRecentWorkQuestion("planlanan iş varmı?"), true);
  assert.equal(isPureRecentWorkQuestion("planlanan işleri uygula"), false);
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
