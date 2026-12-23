import { beforeEach, describe, expect, it } from "vitest";
import { presentDashboard } from "@/modules/tasks/dashboard/dashboard-presenter";
import { taskStatus } from "@/modules/tasks/domain/task";
import { spotBefore } from "@/modules/tasks/task-map/step-places";
import { world } from "../world";

const GATE = "Fix the gate";

describe("task map", () => {
  let app: ReturnType<typeof world>;
  const order = () => {
    app.connect(GATE, "Video", "Buy latch");
    app.connect(GATE, "Buy latch", "Install");
  };
  const ids = (step: string) => ({ taskId: app.task(GATE).id, stepId: app.step(GATE, step).id });
  const swap = (step: string, other: string) => app.act({ type: "step.swap", ...ids(step), withId: app.step(GATE, other).id });
  const places = () => presentDashboard(app.state, "2026-12-22", 0).boxes[0].places;
  const row = () => places().flat().map((n) => n.title);
  const node = (title: string) => places().flat().find((n) => n.title === title)!;
  // What the "+" in front of a card does.
  const spot = (card: string) => {
    const all = places();
    const at = all.findIndex((place) => place.some((n) => n.title === card));
    return spotBefore(all[at - 1] ?? null, all[at]);
  };
  const addInFrontOf = (card: string, title: string) => app.act({ type: "step.add", taskId: app.task(GATE).id, title, ...spot(card)! });

  beforeEach(() => {
    app = world();
    app.given(GATE, { steps: ["Video", "Buy latch", "Install"], strict: true, picked: true });
  });

  it("sets the order by connecting steps", () => {
    order();
    expect(app.states(GATE)).toEqual({ Video: "ready", "Buy latch": "locked", Install: "locked" });
  });

  it("unlocks the following step when one is finished", () => {
    order();
    app.finishStep(GATE, "Video");
    expect(app.states(GATE)["Buy latch"]).toBe("ready");
  });

  it("adds a step between two steps", () => {
    order();
    app.finishStep(GATE, "Video");
    app.addBetween(GATE, "Measure the gap", "Video", "Buy latch");

    expect(app.states(GATE)).toMatchObject({ "Measure the gap": "ready", "Buy latch": "locked" });
    app.finishStep(GATE, "Measure the gap");
    expect(app.states(GATE)["Buy latch"]).toBe("ready");
  });

  it("refuses to add a step before a finished one", () => {
    order();
    app.finishStep(GATE, "Video");
    app.finishStep(GATE, "Buy latch");
    expect(() => app.addBetween(GATE, "Measure", "Video", "Buy latch")).toThrow(/already under way/);
  });

  it("refuses a loop", () => {
    order();
    expect(() => app.connect(GATE, "Install", "Video")).toThrow(/loop/);
  });

  it("frees a step when its connection is removed", () => {
    app.connect(GATE, "Video", "Buy latch");
    app.act({ type: "step.disconnect", taskId: app.task(GATE).id, from: app.step(GATE, "Video").id, to: app.step(GATE, "Buy latch").id });
    expect(app.states(GATE)).toMatchObject({ Video: "ready", "Buy latch": "ready" });
  });

  it("keeps the details saved on a step", () => {
    app.act({ type: "step.update", ...ids("Buy latch"), title: "Buy latch", details: "Size 40 mm", links: ["https://example.com/latch"] });
    expect(app.step(GATE, "Buy latch")).toMatchObject({ details: "Size 40 mm", links: ["https://example.com/latch"] });
  });

  it("marks a step done early, leaving the next one waiting for the step before", () => {
    order();
    app.finishStep(GATE, "Buy latch");

    expect(row()).toEqual(["Video", "Buy latch", "Install"]);
    expect(app.states(GATE)).toEqual({ Video: "ready", "Buy latch": "done", Install: "locked" });
    app.finishStep(GATE, "Video");
    expect(app.states(GATE).Install).toBe("ready");
  });

  it("reopens any done step", () => {
    order();
    app.finishStep(GATE, "Video");
    app.finishStep(GATE, "Buy latch");
    app.act({ type: "step.reopen", ...ids("Video") });

    expect(app.states(GATE)).toEqual({ Video: "ready", "Buy latch": "done", Install: "locked" });
  });

  it("swaps two steps that have no order", () => {
    swap("Install", "Video");

    expect(row()).toEqual(["Install", "Buy latch", "Video"]);
    expect(Object.values(app.states(GATE))).toEqual(["ready", "ready", "ready"]);
  });

  it("swaps two ordered steps, keeping the chain", () => {
    order();
    app.finishStep(GATE, "Video");
    swap("Install", "Buy latch");

    expect(row()).toEqual(["Video", "Install", "Buy latch"]);
    expect(app.states(GATE)).toEqual({ Video: "done", Install: "ready", "Buy latch": "locked" });
  });

  it("refuses to move a done step", () => {
    app.finishStep(GATE, "Video");

    expect(() => swap("Buy latch", "Video")).toThrow(/done/);
  });

  it("points the arrows of a card at its neighbours, and gives done cards none", () => {
    expect(node("Video")).toMatchObject({ swapLeft: null, swapRight: node("Buy latch").stepId });

    app.finishStep(GATE, "Video");

    expect(node("Video")).toMatchObject({ swapLeft: null, swapRight: null });
    expect(node("Buy latch")).toMatchObject({ swapLeft: null, swapRight: node("Install").stepId });
  });

  it.each([
    ["Buy latch", ["Video", "Collect documents", "Buy latch", "Install"]],
    ["Video", ["Collect documents", "Video", "Buy latch", "Install"]],
  ])("adds a step with no lock in front of %s", (card, expected) => {
    addInFrontOf(card, "Collect documents");

    expect(row()).toEqual(expected);
    expect(Object.values(app.states(GATE))).not.toContain("locked");
  });

  it("adds a step into a chain from the card after it", () => {
    order();
    addInFrontOf("Buy latch", "Measure");

    expect(row()).toEqual(["Video", "Measure", "Buy latch", "Install"]);
    // The added step has the box unticked, so only the steps behind it wait.
    expect(app.states(GATE)).toMatchObject({ Measure: "ready", "Buy latch": "locked" });
  });

  it("offers no + in front of a done step", () => {
    app.finishStep(GATE, "Video");

    expect(spot("Video")).toBeNull();
  });

  it("finishes the task with its last step", () => {
    order();
    app.finishStep(GATE, "Video");
    app.finishStep(GATE, "Buy latch");
    app.finishStep(GATE, "Install");
    expect(taskStatus(app.task(GATE))).toBe("done");
  });

  it("joins the steps around a deleted one", () => {
    order();
    app.act({ type: "step.delete", ...ids("Buy latch") });

    expect(app.states(GATE)).toEqual({ Video: "ready", Install: "locked" });
  });
});
