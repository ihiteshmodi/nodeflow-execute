import { describe, expect, it } from "vitest";
import { emptyState, type AppState } from "./app-state";
import { applyAction, type ActionContext } from "./actions";

const TODAY = "2026-12-22"; // a Tuesday
const ctx = (today = TODAY): ActionContext => {
  let n = 0;
  return { today, now: `${today}T09:00:00.000Z`, newId: () => `id-${++n}` };
};

function withPipeline(state: AppState, input = { title: "Build App", steps: [{ title: "Schema", dependsOn: [] }, { title: "UI", dependsOn: [0] }] }) {
  return applyAction(state, { type: "pipeline.create", ...input }, ctx());
}

describe("pipeline actions", () => {
  it("creates a pipeline with its first step ready and the rest locked", () => {
    const state = withPipeline(emptyState());
    const [p] = state.pipelines;
    expect(p.nodes.map((n) => n.state)).toEqual(["ready", "locked"]);
    expect(p.nodes[1].dependsOn).toEqual([p.nodes[0].id]);
  });

  it("unlocks the next step and frees the frog slot when the last step is verified", () => {
    let state = withPipeline(emptyState());
    const pipeline = state.pipelines[0];
    state = applyAction(state, { type: "frog.pin", pipelineId: pipeline.id, role: "primary" }, ctx());
    state = applyAction(state, { type: "pipeline.defer", pipelineId: pipeline.id }, ctx());

    const [first, second] = pipeline.nodes;
    state = applyAction(state, { type: "pipeline.completeStep", pipelineId: pipeline.id, stepId: first.id }, ctx());
    expect(state.pipelines[0].nodes[1].state).toBe("ready");
    expect(state.frogSlots.primaryId).toBe(pipeline.id);

    state = applyAction(state, { type: "pipeline.completeStep", pipelineId: pipeline.id, stepId: second.id }, ctx());
    expect(state.frogSlots.primaryId).toBeNull();
    expect(state.pipelines[0].delayCount).toBe(0);
  });

  it("counts a deferral and records the day it was pushed", () => {
    let state = withPipeline(emptyState());
    state = applyAction(state, { type: "pipeline.defer", pipelineId: state.pipelines[0].id }, ctx());
    expect(state.pipelines[0]).toMatchObject({ delayCount: 1, lastDeferredDate: TODAY });
  });

  it("counts only one delay per day, and another the next day", () => {
    let state = withPipeline(emptyState());
    const defer = { type: "pipeline.defer", pipelineId: state.pipelines[0].id } as const;
    state = applyAction(state, defer, ctx());
    state = applyAction(state, defer, ctx());
    expect(state.pipelines[0].delayCount).toBe(1);

    state = applyAction(state, defer, ctx("2026-12-23"));
    expect(state.pipelines[0]).toMatchObject({ delayCount: 2, lastDeferredDate: "2026-12-23" });
  });

  it("keeps an initiated step in its frog slot until it is verified", () => {
    let state = withPipeline(emptyState());
    const pipeline = state.pipelines[0];
    state = applyAction(state, { type: "frog.pin", pipelineId: pipeline.id, role: "primary" }, ctx());
    state = applyAction(
      state,
      { type: "pipeline.initiateStep", pipelineId: pipeline.id, stepId: pipeline.nodes[0].id, agentNote: "started" },
      ctx(),
    );
    expect(state.pipelines[0].nodes[0].state).toBe("initiated");
    expect(state.frogSlots.primaryId).toBe(pipeline.id);
  });

  it("pulls the Up Next pipeline before the longest-idle one", () => {
    let state = emptyState();
    state = withPipeline(state, { title: "Old", steps: [{ title: "a", dependsOn: [] }] });
    state = withPipeline(state, { title: "Urgent", steps: [{ title: "b", dependsOn: [] }] });
    const [oldOne, urgent] = state.pipelines;
    state = { ...state, pipelines: [{ ...oldOne, lastTouchedOn: "2026-12-01" }, { ...urgent, lastTouchedOn: TODAY }] };
    state = applyAction(state, { type: "pipeline.setUpNext", pipelineId: urgent.id, upNext: true }, ctx());

    state = applyAction(state, { type: "frog.pullNext", role: "primary" }, ctx());
    expect(state.frogSlots.primaryId).toBe(urgent.id);
  });
});

describe("routine actions", () => {
  const chainRoutine = () => {
    const state = applyAction(
      emptyState(),
      {
        type: "routine.create",
        kind: "chain",
        title: "Skincare",
        cadence: { kind: "every_day" },
        steps: [{ title: "Serum", dependsOn: [] }, { title: "Moisturizer", dependsOn: [0] }],
      },
      ctx(),
    );
    return state;
  };

  it("unlocks the second chained step only after the first is checked today", () => {
    let state = chainRoutine();
    const routine = state.routines[0];
    if (routine.kind !== "chain") throw new Error("expected a chain routine");
    const [serum, moist] = routine.nodes;

    expect(() => applyAction(state, { type: "routine.checkNode", routineId: routine.id, nodeId: moist.id }, ctx())).toThrow(/locked/);

    state = applyAction(state, { type: "routine.checkNode", routineId: routine.id, nodeId: serum.id }, ctx());
    state = applyAction(state, { type: "routine.checkNode", routineId: routine.id, nodeId: moist.id }, ctx());
    expect(state.routines[0]).toMatchObject({ nodes: [{ doneOn: TODAY }, { doneOn: TODAY }] });
  });

  it("resets chained steps the next day", () => {
    let state = chainRoutine();
    const routine = state.routines[0];
    if (routine.kind !== "chain") throw new Error("expected a chain routine");
    state = applyAction(state, { type: "routine.checkNode", routineId: routine.id, nodeId: routine.nodes[0].id }, ctx());

    expect(() =>
      applyAction(state, { type: "routine.checkNode", routineId: routine.id, nodeId: routine.nodes[1].id }, ctx("2026-12-23")),
    ).toThrow(/locked/);
  });

  it("rejects checking a routine on a day it is not due", () => {
    const state = applyAction(
      emptyState(),
      {
        type: "routine.create",
        kind: "chain",
        title: "Mon only",
        cadence: { kind: "weekdays", days: [1] },
        steps: [{ title: "Gym", dependsOn: [] }],
      },
      ctx(),
    );
    const routine = state.routines[0];
    if (routine.kind !== "chain") throw new Error("expected a chain routine");
    expect(() => applyAction(state, { type: "routine.checkNode", routineId: routine.id, nodeId: routine.nodes[0].id }, ctx())).toThrow(/not due/);
  });

  it("toggles a volume stage on and off for today", () => {
    let state = applyAction(
      emptyState(),
      {
        type: "routine.create",
        kind: "stages",
        title: "Water",
        cadence: { kind: "every_day" },
        targetTotal: 3.5,
        unit: "L",
        stages: [{ label: "Morning", value: 1 }],
      },
      ctx(),
    );
    const routine = state.routines[0];
    if (routine.kind !== "stages") throw new Error("expected a stages routine");
    const stageId = routine.stages[0].id;

    state = applyAction(state, { type: "routine.checkStage", routineId: routine.id, stageId }, ctx());
    expect(state.routines[0]).toMatchObject({ stages: [{ checkedOn: TODAY }] });
    state = applyAction(state, { type: "routine.checkStage", routineId: routine.id, stageId }, ctx());
    expect(state.routines[0]).toMatchObject({ stages: [{ checkedOn: null }] });
  });
});

describe("quick task actions", () => {
  it("adds a quick task with a trailing date word parsed as its schedule", () => {
    const state = applyAction(emptyState(), { type: "quick.add", text: "Place order Fri" }, ctx());
    expect(state.quickTasks[0]).toMatchObject({ title: "Place order", scheduledFor: "2026-12-25", checked: false });
  });

  it("sweeps only the tasks that are due now", () => {
    const shared = ctx();
    let state = applyAction(emptyState(), { type: "quick.add", text: "Call bank" }, shared);
    state = applyAction(state, { type: "quick.add", text: "Place order Fri" }, shared);
    state = applyAction(state, { type: "quick.sweepAll" }, shared);
    expect(state.quickTasks.map((t) => t.checked)).toEqual([true, false]);
  });
});

describe("action validation", () => {
  it("rejects an unknown action type", () => {
    expect(() => applyAction(emptyState(), { type: "nope" } as never, ctx())).toThrow(/Unknown action/);
  });
});
