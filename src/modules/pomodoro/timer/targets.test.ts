import { describe, expect, it } from "vitest";
import { applyAction, type Action } from "@/modules/state/actions";
import { emptyState, type AppState } from "@/modules/state/app-state";
import { readyTargets, resolveTarget } from "./targets";

const TODAY = "2026-12-22";

function build(actions: ((state: AppState) => Action)[]): AppState {
  let n = 0;
  const ctx = { today: TODAY, now: `${TODAY}T09:00:00.000Z`, newId: () => `id-${++n}` };
  return actions.reduce((state, action) => applyAction(state, action(state), ctx), emptyState());
}

const state = build([
  () => ({ type: "pipeline.create", title: "Blog", steps: [{ title: "Draft", dependsOn: [] }] }),
  () => ({ type: "pipeline.create", title: "Build App", steps: [{ title: "Schema", dependsOn: [] }, { title: "UI", dependsOn: [0] }] }),
  () => ({
    type: "routine.create",
    kind: "chain",
    title: "Skincare",
    cadence: { kind: "every_day" },
    steps: [{ title: "Serum", dependsOn: [] }, { title: "Cream", dependsOn: [0] }],
  }),
  (s) => ({ type: "frog.pin", pipelineId: s.pipelines[1].id, role: "primary" }),
]);

describe("pomodoro targets", () => {
  it("offers every ready pipeline step and today's unlocked routine steps", () => {
    expect(readyTargets(state, TODAY).map((t) => [t.label, t.pipelineName ?? t.itemType])).toEqual([
      ["Draft", "Blog"],
      ["Schema", "Build App"],
      ["Serum", "routine_chain"],
    ]);
  });

  it("preloads the Primary Frog unless another ready step is attached", () => {
    expect(resolveTarget(state, TODAY, null)?.label).toBe("Schema");
    const draft = readyTargets(state, TODAY)[0];
    expect(resolveTarget(state, TODAY, draft)?.label).toBe("Draft");
    expect(resolveTarget(state, TODAY, { ...draft, key: "gone" })?.label).toBe("Schema");
  });
});
