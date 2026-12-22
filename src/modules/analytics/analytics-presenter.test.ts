import { describe, expect, it } from "vitest";
import type { LoggedSession } from "@/modules/pomodoro/log-session/pomodoro-log-line";
import type { AppState } from "@/modules/state/app-state";
import { buildState, newPipeline } from "@/modules/state/test-support";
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

describe("delay report", () => {
  it("ranks what was put off most and averages the days lost before finishing", () => {
    const built = buildState([newPipeline("A", "a"), newPipeline("B", "b"), newPipeline("C", "c")]);
    const [a, b, c] = built.pipelines;
    const done = (p: typeof a) => ({ ...p, nodes: p.nodes.map((n) => ({ ...n, state: "done" as const })) });
    const state: AppState = {
      ...built,
      pipelines: [
        { ...done(a), totalDelays: 4, longestStreak: 2 },
        { ...done(b), totalDelays: 1, longestStreak: 1 },
        { ...c, totalDelays: 6, longestStreak: 6, delayCount: 6 },
      ],
    };

    const { delays } = presentAnalytics(state, [], TODAY);

    expect(delays.mostDelayed).toEqual([
      { title: "C", days: 6 },
      { title: "A", days: 4 },
      { title: "B", days: 1 },
    ]);
    expect(delays.streaks[0]).toEqual({ title: "C", days: 6 });
    expect(delays.averageBeforeDone).toBe(2.5);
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

describe("agent throughput", () => {
  it("averages the time verified steps spent with an agent", () => {
    const built = buildState([newPipeline("A", "a", "b", "c")]);
    const [pipeline] = built.pipelines;
    const nodes = pipeline.nodes.map((n, i) =>
      i < 2
        ? { ...n, state: "done" as const, initiatedAt: "2026-12-22T09:00:00.000Z", doneAt: `2026-12-22T1${i}:00:00.000Z` }
        : n,
    );

    const { agent } = presentAnalytics({ ...built, pipelines: [{ ...pipeline, nodes }] }, [], TODAY);

    expect(agent).toEqual({ verified: 2, average: "1h 30m" });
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
