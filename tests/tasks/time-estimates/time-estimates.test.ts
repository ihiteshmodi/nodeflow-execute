import { describe, expect, it } from "vitest";
import { presentBacklog } from "@/modules/tasks/backlog/backlog-presenter";
import { presentDashboard } from "@/modules/tasks/dashboard/dashboard-presenter";
import { world } from "../world";

const TODAY = "2026-12-22";

function app() {
  const w = world();
  for (const title of ["Call bank", "Buy latch", "Tidy desk"]) w.given(title);
  w.given("Fix the gate", { steps: ["Measure"] });
  const at = (title: string) => {
    for (const task of w.state.tasks) {
      if (task.title === title && !task.steps.length) return { taskId: task.id, stepId: null };
      const step = task.steps.find((s) => s.title === title);
      if (step) return { taskId: task.id, stepId: step.id };
    }
    throw new Error(`No step called ${title}`);
  };
  const time = (minutes: number, ...titles: string[]) => w.act({ type: "tasks.setMinutes", items: titles.map(at), minutes });
  const times = () =>
    Object.fromEntries(
      presentBacklog(w.state, TODAY, { section: "steps" })
        .groups.flatMap((g) => g.rows)
        .map((r) => [r.title, r.minutes]),
    );
  const quick = (show: "picked" | "all" = "all") => presentDashboard(w.state, TODAY, 0).quickWins[show].map((c) => c.title);
  const pickUp = (title: string) => w.act({ type: "task.pickUp", taskId: w.task(title).id });
  return { world: w, time, times, quick, pickUp };
}

describe("time estimates", () => {
  it("sets one time on several steps at once, and undo clears them", () => {
    const { time, times, world: w } = app();

    time(5, "Call bank", "Measure");
    expect(times()).toMatchObject({ "Call bank": 5, Measure: 5, "Buy latch": null });

    w.act({ type: "undo" });
    expect(times()).toMatchObject({ "Call bank": null, Measure: null });
  });

  it.each([0, -5, 2.5])("refuses %s minutes", (minutes) => {
    const { time } = app();

    expect(() => time(minutes, "Call bank")).toThrow(/whole number of minutes/);
  });

  it("lists steps with no task in Quick wins, quickest first and untimed last", () => {
    const { time, quick } = app();

    time(30, "Tidy desk");
    time(2, "Buy latch");

    expect(quick()).toEqual(["Buy latch", "Tidy desk", "Call bank"]);
  });

  it("shows what is on the dashboard with no task in Quick wins, quickest first, with no box of its own", () => {
    const { time, quick, pickUp, world: w } = app();
    pickUp("Tidy desk");
    pickUp("Call bank");
    pickUp("Fix the gate");
    time(30, "Tidy desk");
    time(5, "Call bank");

    const view = presentDashboard(w.state, TODAY, 0);

    expect(quick("picked")).toEqual(["Call bank", "Tidy desk"]);
    expect(view.boxes.map((b) => b.title)).toEqual(["Fix the gate"]);
    expect(view.order.map((b) => b.title)).toEqual(["Fix the gate"]);
  });

  it("adds what is not on the dashboard under All, in Focus and due only", () => {
    const { quick, pickUp, world: w } = app();
    pickUp("Call bank");
    w.act({ type: "tasks.setGroup", taskIds: [w.task("Buy latch").id], group: "extra" });
    w.act({ type: "task.add", title: "Renew pass", category: "Home", scheduledFor: "2026-12-29" });

    expect(quick("picked")).toEqual(["Call bank"]);
    expect(quick("all")).toEqual(["Call bank", "Tidy desk"]);
  });

  it("keeps a waiting step in view, counted and listed under Waiting", () => {
    const { pickUp, world: w } = app();
    pickUp("Call bank");
    const taskId = w.task("Call bank").id;
    w.act({ type: "tasks.setStatus", taskId, stepId: w.task("Call bank").steps[0].id, status: "waiting" });

    const view = presentDashboard(w.state, TODAY, 0, "waiting");

    expect(view.quickWins.picked).toMatchObject([{ title: "Call bank", status: "waiting" }]);
    expect(view.counts.waiting).toBe(1);
    expect(presentDashboard(w.state, TODAY, 0, "blocked").quickWins.picked).toEqual([]);
  });

  it("drops a step from Quick wins once it is done, on the dashboard or not", () => {
    const { quick, pickUp, world: w } = app();
    pickUp("Call bank");
    const view = () => presentDashboard(w.state, TODAY, 0);

    for (const { taskId, stepId } of view().quickWins.all.filter((c) => c.title !== "Buy latch")) {
      w.act({ type: "tasks.setStatus", taskId, stepId, status: "done" });
    }

    expect(quick()).toEqual(["Buy latch"]);
    expect(view().finished.map((t) => t.title).sort()).toEqual(["Call bank", "Tidy desk"]);
  });

  it("keeps the time with the step when it joins a task and leaves again, or is picked up and put back", () => {
    const { time, times, world: w } = app();
    time(2, "Buy latch");

    w.act({ type: "step.take", taskId: w.task("Fix the gate").id, sourceId: w.task("Buy latch").id, sourceStepId: null, after: [], before: [] });
    expect(times()["Buy latch"]).toBe(2);
    w.act({ type: "step.release", taskId: w.task("Fix the gate").id, stepId: w.step("Fix the gate", "Buy latch").id });
    expect(times()["Buy latch"]).toBe(2);

    w.act({ type: "task.pickUp", taskId: w.task("Buy latch").id });
    expect(times()["Buy latch"]).toBe(2);
    w.act({ type: "task.putBack", taskId: w.task("Buy latch").id });
    expect(times()["Buy latch"]).toBe(2);
  });
});
