import { describe, expect, it } from "vitest";
import { applyAction, type Action } from "@/modules/state/actions";
import { emptyState, type AppState } from "@/modules/state/app-state";
import { presentStatus } from "./status-presenter";

const TODAY = "2026-12-22";

function build(actions: ((state: AppState) => Action)[], today = TODAY): AppState {
  let n = 0;
  const ctx = { today, now: `${today}T09:00:00.000Z`, newId: () => `id-${++n}` };
  return actions.reduce((state, action) => applyAction(state, action(state), ctx), emptyState());
}

const create = (title: string, ...steps: string[]) => (): Action => ({
  type: "pipeline.create",
  title,
  steps: steps.map((step, i) => ({ title: step, dependsOn: i === 0 ? [] : [i - 1] })),
});

describe("status pills", () => {
  it("counts ready and initiated steps, delayed pipelines and due quick tasks", () => {
    const state = build([
      create("Build App", "Schema", "UI"),
      create("Blog", "Draft"),
      create("Taxes", "Collect"),
      (s) => ({ type: "pipeline.initiateStep", pipelineId: s.pipelines[1].id, stepId: s.pipelines[1].nodes[0].id }),
      (s) => ({ type: "pipeline.defer", pipelineId: s.pipelines[2].id }),
      () => ({ type: "quick.add", text: "Call bank" }),
      () => ({ type: "quick.add", text: "Place order Fri" }),
    ]);

    expect(presentStatus(state, TODAY)).toEqual({ ready: 2, waiting: 1, delayed: 1, quick: 1 });
  });

  it("ignores parked pipelines", () => {
    const state = build([create("Someday", "Idea")]);
    const parked = { ...state, pipelines: [{ ...state.pipelines[0], icebox: true, delayCount: 4 }] };

    expect(presentStatus(parked, TODAY)).toMatchObject({ ready: 0, delayed: 0 });
  });
});
