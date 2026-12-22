import { describe, expect, it } from "vitest";
import { buildState } from "@/modules/state/test-support";
import { cadenceFor, presentRoutines } from "./routines-presenter";

const TODAY = "2026-12-22"; // Tuesday

describe("today's routines", () => {
  it("lists each parallel starter with its follow-up, locked until the starter is checked", () => {
    const state = buildState([
      () => ({
        type: "routine.create",
        kind: "chain",
        title: "Kojic acid",
        cadence: { kind: "every_day" },
        steps: [
          { title: "Kojic on body", dependsOn: [] },
          { title: "Kojic on lips", dependsOn: [] },
          { title: "Moisturizer on body", dependsOn: [0] },
          { title: "Moisturizer on lips", dependsOn: [1] },
        ],
      }),
      (s) => {
        const routine = s.routines[0];
        if (routine.kind !== "chain") throw new Error("chain expected");
        return { type: "routine.checkNode", routineId: routine.id, nodeId: routine.nodes[0].id };
      },
    ]);

    const [routine] = presentRoutines(state, TODAY).due;

    expect(routine.kind === "chain" && routine.steps.map((s) => [s.title, s.depth, s.state])).toEqual([
      ["Kojic on body", 0, "done"],
      ["Moisturizer on body", 1, "ready"],
      ["Kojic on lips", 0, "ready"],
      ["Moisturizer on lips", 1, "locked"],
    ]);
  });

  it("shows the running total of a staged routine", () => {
    const state = buildState([
      () => ({
        type: "routine.create",
        kind: "stages",
        title: "Water",
        cadence: { kind: "every_day" },
        targetTotal: 3.5,
        unit: "L",
        stages: [
          { label: "Morning", value: 1 },
          { label: "Afternoon", value: 1.5 },
        ],
      }),
      (s) => {
        const routine = s.routines[0];
        if (routine.kind !== "stages") throw new Error("stages expected");
        return { type: "routine.checkStage", routineId: routine.id, stageId: routine.stages[0].id };
      },
    ]);

    expect(presentRoutines(state, TODAY).due[0]).toMatchObject({
      progress: "1.0L / 3.5L",
      stages: [{ label: "Morning · 1.0L", checked: true }, { checked: false }],
    });
  });

  it("keeps a routine that is not due today apart, with its cadence still editable", () => {
    const state = buildState([
      () => ({
        type: "routine.create",
        kind: "chain",
        title: "Gym",
        cadence: cadenceFor("mwf", TODAY),
        steps: [{ title: "Lift", dependsOn: [] }],
      }),
    ]);

    const view = presentRoutines(state, TODAY);

    expect(view.due).toEqual([]);
    expect(view.later).toMatchObject([{ title: "Gym", cadence: "mwf" }]);
  });
});
