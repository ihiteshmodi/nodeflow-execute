import { describe, expect, it } from "vitest";
import { emptyState, type AppState } from "./app-state";
import { applyAction, ActionError, type Action, type ActionContext } from "./actions";
import { buildState } from "./test-support";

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

describe("frog slot actions", () => {
  const three = () => {
    let state = emptyState();
    const shared = ctx();
    for (const title of ["A", "B"]) {
      state = applyAction(state, { type: "pipeline.create", title, steps: [{ title: "s", dependsOn: [] }] }, shared);
    }
    return state;
  };

  it("refuses to pin the same pipeline twice or a finished one", () => {
    let state = three();
    const [a, b] = state.pipelines;
    state = applyAction(state, { type: "frog.pin", pipelineId: a.id, role: "primary" }, ctx());
    expect(() => applyAction(state, { type: "frog.pin", pipelineId: a.id, role: "secondary" }, ctx())).toThrow(/already/);

    state = applyAction(state, { type: "pipeline.completeStep", pipelineId: b.id, stepId: b.nodes[0].id }, ctx());
    expect(() => applyAction(state, { type: "frog.pin", pipelineId: b.id, role: "secondary" }, ctx())).toThrow(/finished/);
  });

  it("never pulls a parked pipeline", () => {
    const state = three();
    const parked = { ...state, pipelines: state.pipelines.map((p) => ({ ...p, icebox: true })) };
    expect(() => applyAction(parked, { type: "frog.pullNext", role: "primary" }, ctx())).toThrow(/No ready priority/);
  });
});

describe("step notes and rescheduling", () => {
  it("saves the agent note on a step", () => {
    let state = withPipeline(emptyState());
    const [p] = state.pipelines;
    state = applyAction(state, { type: "pipeline.noteStep", pipelineId: p.id, stepId: p.nodes[0].id, agentNote: "Migrations verified" }, ctx());
    expect(state.pipelines[0].nodes[0].agentNote).toBe("Migrations verified");
  });

  it("rescheduling clears the delay and parks the pipeline until that day", () => {
    let state = withPipeline(emptyState());
    const id = state.pipelines[0].id;
    state = applyAction(state, { type: "pipeline.defer", pipelineId: id }, ctx());
    state = applyAction(state, { type: "pipeline.schedule", pipelineId: id, scheduledFor: "2026-12-28" }, ctx());
    expect(state.pipelines[0]).toMatchObject({ delayCount: 0, scheduledFor: "2026-12-28" });

    state = applyAction(state, { type: "pipeline.defer", pipelineId: id }, ctx());
    expect(state.pipelines[0]).toMatchObject({ delayCount: 0, totalDelays: 1 });
  });
});

describe("routine cadence", () => {
  it("changes a routine's cadence", () => {
    let state = applyAction(
      emptyState(),
      { type: "routine.create", kind: "chain", title: "Skincare", cadence: { kind: "every_day" }, steps: [{ title: "Serum", dependsOn: [] }] },
      ctx(),
    );
    state = applyAction(state, { type: "routine.setCadence", routineId: state.routines[0].id, cadence: { kind: "weekdays", days: [1, 3, 5] } }, ctx());
    expect(state.routines[0].cadence).toEqual({ kind: "weekdays", days: [1, 3, 5] });
  });
});

describe("quick task actions", () => {
  it("schedules a repeating task on its first matching day", () => {
    const state = applyAction(
      emptyState(),
      { type: "quick.add", text: "Water plants", repeat: { kind: "weekdays", days: [6] } },
      ctx(),
    );
    expect(state.quickTasks[0]).toMatchObject({ scheduledFor: "2026-12-26", repeat: { kind: "weekdays", days: [6] } });
  });

  it("lets a chosen date override a date word in the text", () => {
    const state = applyAction(emptyState(), { type: "quick.add", text: "Ship it Fri", scheduledFor: "2026-12-30" }, ctx());
    expect(state.quickTasks[0]).toMatchObject({ title: "Ship it", scheduledFor: "2026-12-30" });
  });

  it("starts an every-other-day task on the chosen date", () => {
    const state = applyAction(
      emptyState(),
      { type: "quick.add", text: "Water plants", scheduledFor: "2026-12-23", repeat: { kind: "every_other_day", anchor: TODAY } },
      ctx(),
    );
    expect(state.quickTasks[0]).toMatchObject({ scheduledFor: "2026-12-23", repeat: { anchor: "2026-12-23" } });
  });

  it("drops a task, or promotes it to a one-step pipeline", () => {
    const shared = ctx();
    let state = applyAction(emptyState(), { type: "quick.add", text: "Call bank" }, shared);
    state = applyAction(state, { type: "quick.add", text: "Plan trip" }, shared);
    state = applyAction(state, { type: "quick.drop", quickTaskId: state.quickTasks[0].id }, shared);
    state = applyAction(state, { type: "quick.promote", quickTaskId: state.quickTasks[0].id }, shared);

    expect(state.quickTasks).toEqual([]);
    expect(state.pipelines).toMatchObject([{ title: "Plan trip", nodes: [{ title: "Plan trip", state: "ready" }] }]);
  });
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

describe("editing", () => {
  const edit = () => {
    let state = withPipeline(emptyState());
    const [p] = state.pipelines;
    const [schema, ui] = p.nodes;
    state = applyAction(state, { type: "pipeline.completeStep", pipelineId: p.id, stepId: schema.id }, ctx());
    return { state, p, schema, ui };
  };

  it("keeps progress when steps are added and re-locks a step that gains a prerequisite", () => {
    const { state, p, schema, ui } = edit();
    const next = applyAction(
      state,
      {
        type: "pipeline.update",
        pipelineId: p.id,
        title: "Build App v2",
        steps: [
          { id: schema.id, title: "Schema", dependsOn: [] },
          { title: "API", dependsOn: [0], notePath: "notes/api.md" },
          { id: ui.id, title: "UI", dependsOn: [1] },
        ],
      },
      ctx(),
    );

    expect(next.pipelines[0].title).toBe("Build App v2");
    expect(next.pipelines[0].nodes.map((n) => [n.title, n.state])).toEqual([
      ["Schema", "done"],
      ["API", "ready"],
      ["UI", "locked"],
    ]);
    expect(next.pipelines[0].nodes[1].notePath).toBe("notes/api.md");
  });

  it("refuses to put an unfinished step in front of a finished one", () => {
    const { state, p, schema } = edit();
    const reorder: Action = {
      type: "pipeline.update",
      pipelineId: p.id,
      title: p.title,
      steps: [
        { title: "Research", dependsOn: [] },
        { id: schema.id, title: "Schema", dependsOn: [0] },
      ],
    };

    expect(() => applyAction(state, reorder, ctx())).toThrow(/finished/);
  });

  it("will not park a pinned pipeline", () => {
    const { state: built, p } = edit();
    const state = applyAction(built, { type: "frog.pin", pipelineId: p.id, role: "primary" }, ctx());

    expect(() => applyAction(state, { type: "pipeline.setIcebox", pipelineId: p.id, icebox: true }, ctx())).toThrow(/pinned/);
  });

  it("keeps today's checks when a routine is edited", () => {
    let state = buildState([
      () => ({ type: "routine.create", kind: "chain", title: "Skin", cadence: { kind: "every_day" }, steps: [{ title: "Serum", dependsOn: [] }] }),
    ]);
    const routine = state.routines[0];
    if (routine.kind !== "chain") throw new Error("chain expected");
    const [serum] = routine.nodes;
    state = applyAction(state, { type: "routine.checkNode", routineId: routine.id, nodeId: serum.id }, ctx());
    state = applyAction(
      state,
      {
        type: "routine.update",
        kind: "chain",
        routineId: routine.id,
        title: "Skincare",
        cadence: { kind: "every_day" },
        steps: [
          { id: serum.id, title: "Serum", dependsOn: [] },
          { title: "Cream", dependsOn: [0] },
        ],
      },
      ctx(),
    );

    expect(state.routines[0]).toMatchObject({ title: "Skincare", nodes: [{ doneOn: TODAY }, { doneOn: null }] });
  });

  it.each([
    ["no stages", 3, []],
    ["a zero target", 0, [{ label: "a", value: 1 }]],
    ["a zero-value stage", 3, [{ label: "a", value: 0 }]],
  ])("rejects a staged routine with %s", (_, targetTotal, stages) => {
    expect(() =>
      applyAction(
        emptyState(),
        { type: "routine.create", kind: "stages", title: "Water", cadence: { kind: "every_day" }, targetTotal, unit: "L", stages },
        ctx(),
      ),
    ).toThrow(ActionError);
  });

  it("rejects a step without a name", () => {
    expect(() => withPipeline(emptyState(), { title: "X", steps: [{ title: "  ", dependsOn: [] }] })).toThrow(/name/);
  });
});

describe("history for analytics", () => {
  it("remembers how long a pipeline was put off after it is finished", () => {
    let state = withPipeline(emptyState(), { title: "X", steps: [{ title: "a", dependsOn: [] }] });
    const [p] = state.pipelines;
    const defer = { type: "pipeline.defer", pipelineId: p.id } as const;
    state = applyAction(state, defer, ctx());
    state = applyAction(state, defer, ctx());
    state = applyAction(state, defer, ctx("2026-12-23"));
    state = applyAction(state, { type: "pipeline.resetDelay", pipelineId: p.id }, ctx("2026-12-23"));
    state = applyAction(state, defer, ctx("2026-12-24"));
    state = applyAction(state, { type: "pipeline.completeStep", pipelineId: p.id, stepId: p.nodes[0].id }, ctx("2026-12-24"));

    expect(state.pipelines[0]).toMatchObject({ delayCount: 0, totalDelays: 3, longestStreak: 2 });
  });

  it("records how much of a routine was done on each day", () => {
    let state = buildState([
      () => ({
        type: "routine.create",
        kind: "chain",
        title: "Skin",
        cadence: { kind: "every_day" },
        steps: [
          { title: "Serum", dependsOn: [] },
          { title: "Cream", dependsOn: [0] },
        ],
      }),
    ]);
    const routine = state.routines[0];
    if (routine.kind !== "chain") throw new Error("chain expected");
    const check = { type: "routine.checkNode", routineId: routine.id, nodeId: routine.nodes[0].id } as const;
    state = applyAction(state, check, ctx());
    expect(state.routines[0]).toMatchObject({ createdOn: TODAY, history: { [TODAY]: 0.5 } });

    state = applyAction(state, check, ctx());
    expect(state.routines[0].history).toEqual({ [TODAY]: 0 });
  });
});

describe("settings", () => {
  const settings = { resetHour: 4, vaultPath: "  vault/Work ", durations: { focus: 50, break: 10, quick: 3 } };

  it("saves trimmed settings", () => {
    const state = applyAction(emptyState(), { type: "settings.update", settings }, ctx());
    expect(state.settings).toEqual({ ...settings, vaultPath: "vault/Work" });
  });

  it.each([
    ["a reset hour past 23", { resetHour: 24 }],
    ["an empty vault path", { vaultPath: " " }],
    ["a session longer than 90 minutes", { durations: { focus: 91, break: 5, quick: 2 } }],
    ["a zero minute timer", { durations: { focus: 25, break: 5, quick: 0 } }],
  ])("rejects %s", (_, change) => {
    expect(() => applyAction(emptyState(), { type: "settings.update", settings: { ...settings, ...change } }, ctx())).toThrow(ActionError);
  });
});

describe("action validation", () => {
  it("rejects an unknown action type", () => {
    expect(() => applyAction(emptyState(), { type: "nope" } as never, ctx())).toThrow(/Unknown action/);
  });
});
