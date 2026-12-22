import { describe, expect, it } from "vitest";
import { emptyState } from "./app-state";
import { applyAction, ActionError, type ActionContext } from "./actions";
import { buildState } from "./test-support";

const TODAY = "2026-12-22"; // a Tuesday
const ctx = (today = TODAY): ActionContext => {
  let n = 0;
  return { today, now: `${today}T09:00:00.000Z`, newId: () => `id-${++n}` };
};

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

describe("editing routines", () => {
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
    expect(() =>
      applyAction(
        emptyState(),
        { type: "routine.create", kind: "chain", title: "X", cadence: { kind: "every_day" }, steps: [{ title: "  ", dependsOn: [] }] },
        ctx(),
      ),
    ).toThrow(/name/);
  });
});

describe("history for analytics", () => {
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
