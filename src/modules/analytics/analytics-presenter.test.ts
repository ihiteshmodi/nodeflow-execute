import { describe, expect, it } from "vitest";
import type { LoggedSession } from "@/modules/pomodoro/log-session/pomodoro-log-line";
import type { AppState } from "@/modules/state/app-state";
import { buildState } from "@/modules/state/test-support";
import { presentAnalytics } from "./analytics-presenter";

const TODAY = "2026-12-22"; // Tuesday

const session = (date: string, category: string, label: string, minutes: number): LoggedSession => ({
  date,
  time: "09:00",
  plannedMinutes: 25,
  elapsedSeconds: minutes * 60,
  label,
  category,
  completed: true,
});

describe("untouched report", () => {
  it("ranks picked-up tasks by how long they have been left", () => {
    const add = (title: string) => () => ({ type: "task.add" as const, title, category: "Home" });
    const pick = (index: number) => (s: AppState) => ({ type: "task.pickUp" as const, taskId: s.tasks[index].id });
    const built = buildState([add("A"), add("B"), add("C"), pick(0), pick(1)]);
    const tasks = built.tasks.map((t) => (t.title === "B" ? { ...t, lastTouchedOn: "2026-12-12" } : { ...t, lastTouchedOn: "2026-12-18" }));

    const { untouched } = presentAnalytics({ ...built, tasks }, [], TODAY);

    expect(untouched).toEqual([
      { title: "B", days: 10 },
      { title: "A", days: 4 },
    ]);
  });
});

describe("focus log", () => {
  it("totals sessions and minutes by day, week, pipeline and step, leaving breaks out", () => {
    const { focus } = presentAnalytics(
      buildState([]),
      [
        session("2026-12-22", "Build App", "UI", 25),
        session("2026-12-22", "Build App", "UI", 5),
        session("2026-12-21", "Build App", "API", 10),
        session("2026-12-18", "Routine", "Serum", 2),
        session("2026-12-22", "Break", "rest", 10),
      ],
      TODAY,
    );

    expect(focus.days.at(-1)).toEqual({ label: "Tue 22 Dec", sessions: 2, minutes: 30 });
    expect(focus.weeks.slice(-2)).toEqual([
      { label: "Week of Mon 14 Dec", sessions: 1, minutes: 2 },
      { label: "Week of Mon 21 Dec", sessions: 3, minutes: 40 },
    ]);
    expect(focus.groups[0]).toEqual({
      name: "Build App",
      sessions: 3,
      minutes: 40,
      steps: [
        { name: "UI", sessions: 2, minutes: 30 },
        { name: "API", sessions: 1, minutes: 10 },
      ],
    });
  });
});

describe("waiting report", () => {
  it("averages how long finished steps were waiting", () => {
    const built = buildState([
      () => ({
        type: "tasks.import",
        tasks: [{ title: "A", category: "Home", details: "", links: [], source: "A", steps: ["a", "b", "c"].map((title) => ({ title, details: "", links: [] })) }],
      }),
    ]);
    const [task] = built.tasks;
    const steps = task.steps.map((s, i) =>
      i < 2
        ? { ...s, state: "done" as const, waitingSince: "2026-12-22T09:00:00.000Z", doneAt: `2026-12-22T1${i}:00:00.000Z` }
        : s,
    );

    const { waiting } = presentAnalytics({ ...built, tasks: [{ ...task, steps }] }, [], TODAY);

    expect(waiting).toEqual({ finished: 2, average: "1h 30m" });
  });
});

describe("routine consistency", () => {
  it("covers 30 days of each daily routine, blank before it existed", () => {
    const state = buildState(
      [
        () => ({ type: "routine.create", kind: "chain", title: "Skin", cadence: { kind: "every_day" }, steps: [{ title: "s", dependsOn: [] }] }),
      ],
      "2026-12-20",
    );
    const routines = [{ ...state.routines[0], history: { "2026-12-22": 1 } }];

    const [skin] = presentAnalytics({ ...state, routines }, [], TODAY).routines;

    expect(skin.days).toHaveLength(30);
    expect(skin.days.slice(-4).map((d) => d.done)).toEqual([null, 0, 0, 1]);
  });
});
