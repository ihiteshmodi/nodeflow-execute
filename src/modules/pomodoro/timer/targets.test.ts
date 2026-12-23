import { describe, expect, it } from "vitest";
import { buildState } from "@/modules/state/test-support";
import type { AppState } from "@/modules/state/app-state";
import { matchingTargets, readyTargets, resolveTarget } from "./targets";

const TODAY = "2026-12-22";

const task = (title: string, ...steps: string[]) => () => ({
  type: "tasks.import" as const,
  tasks: [{ title, category: "Home", details: "", links: [], source: title, steps: steps.map((s) => ({ title: s, details: "", links: [] })) }],
});
const onTask = (index: number, type: "task.pickUp") => (s: AppState) => ({ type, taskId: s.tasks[index].id });

const state = buildState([
  task("Blog", "Draft"),
  task("Gym bag"),
  task("Not picked", "Hidden"),
  onTask(0, "task.pickUp"),
  onTask(1, "task.pickUp"),
  () => ({
    type: "routine.create",
    kind: "chain",
    title: "Skincare",
    cadence: { kind: "every_day" },
    steps: [{ title: "Serum", dependsOn: [] }, { title: "Cream", dependsOn: [0] }],
  }),
  (s) => ({ type: "task.star", taskId: s.tasks[1].id, starred: true }),
]);

describe("pomodoro targets", () => {
  it("offers the next steps of picked-up tasks, starred first, and today's routine steps", () => {
    expect(readyTargets(state, TODAY).map((t) => [t.label, t.taskName ?? t.itemType])).toEqual([
      ["Gym bag", "Home"],
      ["Draft", "Blog"],
      ["Serum", "routine_chain"],
    ]);
  });

  it("preloads a starred task unless another step is attached", () => {
    expect(resolveTarget(state, TODAY, null)?.label).toBe("Gym bag");
    const draft = readyTargets(state, TODAY)[1];
    expect(resolveTarget(state, TODAY, draft)?.label).toBe("Draft");
    expect(resolveTarget(state, TODAY, { ...draft, key: "gone" })?.label).toBe("Gym bag");
  });

  it.each<[string, string[]]>([
    ["dra", ["Draft"]],
    ["blog", ["Draft"]],
    ["  GYM ", ["Gym bag"]],
    ["routine", ["Serum"]],
    ["", ["Gym bag", "Draft", "Serum"]],
    ["laundry", []],
  ])("narrows the list to what matches %j by step or task name", (typed, labels) => {
    expect(matchingTargets(readyTargets(state, TODAY), typed).map((t) => t.label)).toEqual(labels);
  });
});
