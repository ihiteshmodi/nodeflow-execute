import { beforeEach, describe, expect, it } from "vitest";
import { taskStatus } from "@/modules/tasks/domain/task";
import { world } from "../world";

const GATE = "Fix the gate";

describe("task map", () => {
  let app: ReturnType<typeof world>;
  const order = () => {
    app.connect(GATE, "Video", "Buy latch");
    app.connect(GATE, "Buy latch", "Install");
  };
  const ids = (step: string) => ({ taskId: app.task(GATE).id, stepId: app.step(GATE, step).id });

  beforeEach(() => {
    app = world();
    app.given(GATE, { steps: ["Video", "Buy latch", "Install"], picked: true });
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

  it("refuses to finish a locked step", () => {
    order();
    expect(() => app.finishStep(GATE, "Install")).toThrow(/locked/);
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

  it("finishes the task with its last step", () => {
    order();
    app.finishStep(GATE, "Video");
    app.finishStep(GATE, "Buy latch");
    app.finishStep(GATE, "Install");
    expect(taskStatus(app.task(GATE))).toBe("done");
  });

  it("moves a dragged step to just after the one it was dropped on", () => {
    order();
    app.act({ type: "step.move", ...ids("Install"), afterId: app.step(GATE, "Video").id });

    app.finishStep(GATE, "Video");
    expect(app.states(GATE)).toMatchObject({ Install: "ready", "Buy latch": "locked" });
  });

  it("joins the steps around a deleted one", () => {
    order();
    app.act({ type: "step.delete", ...ids("Buy latch") });

    expect(app.states(GATE)).toEqual({ Video: "ready", Install: "locked" });
  });

  it("reopens a step only while nothing after it has moved on", () => {
    order();
    app.finishStep(GATE, "Video");
    app.finishStep(GATE, "Buy latch");

    expect(() => app.act({ type: "step.reopen", ...ids("Video") })).toThrow(/later step/);
    app.act({ type: "step.reopen", ...ids("Buy latch") });
    expect(app.states(GATE)).toEqual({ Video: "done", "Buy latch": "ready", Install: "locked" });
  });
});

describe("combining tasks", () => {
  it("turns separate tasks into the steps of one", () => {
    const app = world();
    app.given("Get quotes");
    app.given("Check society rules");

    app.act({ type: "task.combine", taskIds: app.state.tasks.map((t) => t.id), title: "Install a door camera" });

    expect(app.state.tasks.map((t) => t.title)).toEqual(["Install a door camera"]);
    expect(app.states("Install a door camera")).toEqual({ "Get quotes": "ready", "Check society rules": "ready" });
  });

  it("needs at least two tasks", () => {
    const app = world();
    app.given("Get quotes");
    expect(() => app.act({ type: "task.combine", taskIds: [app.task("Get quotes").id], title: "Camera" })).toThrow(/at least two/);
  });
});
