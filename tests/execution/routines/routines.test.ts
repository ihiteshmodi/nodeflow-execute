import { describe, expect, it } from "vitest";
import { presentAnalytics } from "@/modules/analytics/analytics-presenter";
import { isDueOn, type Recurrence } from "@/modules/execution/recurrence/recurrence";
import { presentRoutines } from "@/modules/execution/routines-today/routines-presenter";
import { draftFrom, moveStep, toStepInputs, updateStep } from "@/modules/execution/step-editor/step-draft";
import { world } from "../../tasks/world";

const TODAY = "2026-12-22";
const BODY = "Apply Kojic on body";
const MOIST = "Apply moisturizer on body";

function kojic() {
  const app = world();
  app.act({
    type: "routine.create",
    kind: "chain",
    title: "Kojic",
    cadence: { kind: "every_day" },
    steps: [
      { title: BODY, dependsOn: [] },
      { title: MOIST, dependsOn: [0] },
    ],
  });
  const current = () => {
    const [routine] = app.state.routines;
    if (routine.kind !== "chain") throw new Error("chain expected");
    return routine;
  };
  const shown = () => {
    const [view] = presentRoutines(app.state, TODAY).due;
    if (view.kind !== "chain") throw new Error("chain expected");
    return view.steps.map((s) => [s.title, s.state]);
  };
  const draft = () => draftFrom(current().nodes);
  const save = (steps: ReturnType<typeof draft>) =>
    app.act({ type: "routine.update", routineId: current().id, kind: "chain", title: "Kojic", cadence: { kind: "every_day" }, steps: toStepInputs(steps) });
  return { app, current, shown, draft, save };
}

describe("routines", () => {
  it("swaps two linked steps with one move, and the link follows", () => {
    const { shown, draft, save } = kojic();
    const steps = draft();

    save(moveStep(steps, steps[1].key, -1));

    expect(shown()).toEqual([
      [MOIST, "ready"],
      [BODY, "locked"],
    ]);
  });

  it("refuses a step without a name", () => {
    const { draft, save } = kojic();
    const steps = draft();

    expect(() => save(updateStep(steps, steps[0].key, { title: " " }))).toThrow(/needs a name/);
  });

  it("ticks a step before the one it follows", () => {
    const { app, current, shown } = kojic();

    app.act({ type: "routine.checkNode", routineId: current().id, nodeId: current().nodes[1].id });

    expect(shown()).toEqual([
      [BODY, "ready"],
      [MOIST, "done"],
    ]);
  });

  it("deletes a routine", () => {
    const { app, current } = kojic();

    app.act({ type: "routine.delete", routineId: current().id });

    expect(app.state.routines).toEqual([]);
  });

  it.each([
    ["2026-12-22", true],
    ["2026-12-23", false],
    ["2026-12-25", true],
    ["2026-12-28", true],
  ])("knows whether an every-3-days routine is due on %s", (day, due) => {
    expect(isDueOn({ kind: "every_n_days", days: 3, anchor: TODAY }, day)).toBe(due);
  });

  it.each<[string, Recurrence]>([
    ["picked days with no day", { kind: "weekdays", days: [] }],
    ["every 0 days", { kind: "every_n_days", days: 0, anchor: TODAY }],
    ["every 1.5 days", { kind: "every_n_days", days: 1.5, anchor: TODAY }],
  ])("refuses %s", (_, cadence) => {
    const { app, current } = kojic();

    expect(() => app.act({ type: "routine.setCadence", routineId: current().id, cadence })).toThrow(/schedule/);
  });

  it("shows an optional routine marked, and does not count it against consistency", () => {
    const app = world();
    const create = (title: string, optional: boolean) =>
      app.act({ type: "routine.create", kind: "chain", title, optional, cadence: { kind: "every_day" }, steps: [{ title, dependsOn: [] }] });
    create("Code practice", true);
    create("Anki", false);

    expect(presentRoutines(app.state, TODAY).due.map((r) => [r.title, r.optional])).toEqual([
      ["Code practice", true],
      ["Anki", false],
    ]);
    expect(presentAnalytics(app.state, [], TODAY).routines.map((r) => r.title)).toEqual(["Anki"]);
  });

  const three = () => {
    const app = world();
    for (const title of ["Kojic", "Water", "Anki"]) {
      app.act({ type: "routine.create", kind: "chain", title, cadence: { kind: "every_day" }, steps: [{ title, dependsOn: [] }] });
    }
    const id = (title: string) => app.state.routines.find((r) => r.title === title)!.id;
    const swap = (title: string, other: string) => app.act({ type: "routine.swap", routineId: id(title), withId: id(other) });
    const listed = () => presentRoutines(app.state, TODAY).due.map((r) => r.title);
    return { app, swap, listed };
  };

  it("lists routines in the order they were moved into", () => {
    const { swap, listed } = three();

    swap("Anki", "Water");
    swap("Anki", "Kojic");

    expect(listed()).toEqual(["Anki", "Kojic", "Water"]);
  });

  it("swaps two routines that are apart, and undo puts them back", () => {
    const { app, swap, listed } = three();

    swap("Anki", "Kojic");
    expect(listed()).toEqual(["Anki", "Water", "Kojic"]);

    app.act({ type: "undo" });
    expect(listed()).toEqual(["Kojic", "Water", "Anki"]);
  });
});
