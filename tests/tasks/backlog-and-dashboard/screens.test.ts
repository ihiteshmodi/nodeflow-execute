import { describe, expect, it } from "vitest";
import { presentBacklog } from "@/modules/tasks/backlog/backlog-presenter";
import { presentDashboard } from "@/modules/tasks/dashboard/dashboard-presenter";
import { between, placeWindow } from "@/modules/tasks/task-map/step-places";
import { world } from "../world";

const NOW = Date.parse("2026-12-22T11:00:00.000Z");
const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];

const dashboard = (app: ReturnType<typeof world>, today = "2026-12-22") => presentDashboard(app.state, today, NOW);
const titles = (app: ReturnType<typeof world>) => dashboard(app).boxes.map((b) => b.title);
// A real task: only those get a box of their own.
const pickedTask = (app: ReturnType<typeof world>, title: string) => app.given(title, { steps: [`Start ${title}`], picked: true });

// The titles on screen for the first box; `start` is where the arrows left the window.
function onScreen(app: ReturnType<typeof world>, start: number | null = null) {
  const box = dashboard(app).boxes[0];
  const view = placeWindow(box.places.length, box.current, start);
  return { ...view, titles: box.places.slice(view.start, view.end).map((place) => place.map((n) => n.title).join("+")) };
}

function longTask(done: string[]) {
  const app = world();
  app.given("Trip", { steps: LETTERS, ordered: true, picked: true });
  done.forEach((s) => app.finishStep("Trip", s));
  return app;
}

describe("backlog page", () => {
  it("shows only the chosen category", () => {
    const app = world();
    app.given("Fix the gate", { category: "Home" });
    app.given("Update CV", { category: "Job Hunt" });

    const view = presentBacklog(app.state, "2026-12-22", { category: "Home" });

    expect(view.groups.flatMap((g) => g.rows.map((r) => r.title))).toEqual(["Fix the gate"]);
    expect(view.categories).toEqual([
      { name: "Home", count: 1 },
      { name: "Job Hunt", count: 1 },
    ]);
  });
});

describe("dashboard", () => {
  it("shows a box with its step map for a picked-up task", () => {
    const app = world();
    app.given("Update CV", { steps: ["Draft summary"], picked: true });

    expect(dashboard(app).boxes).toEqual([expect.objectContaining({ title: "Update CV", places: [[expect.objectContaining({ title: "Draft summary", state: "ready" })]] })]);
  });

  it("shows every picked-up task, however many", () => {
    const app = world();
    for (const title of LETTERS.slice(0, 7)) pickedTask(app, title);

    expect(titles(app)).toHaveLength(7);
  });

  it("shows starred boxes first", () => {
    const app = world();
    pickedTask(app, "Gym bag");
    pickedTask(app, "Update CV");
    app.act({ type: "task.star", taskId: app.task("Update CV").id, starred: true });

    expect(titles(app)).toEqual(["Update CV", "Gym bag"]);
  });

  const board = () => {
    const app = world();
    for (const title of ["Gym bag", "Call the bank", "Update CV"]) pickedTask(app, title);
    const swap = (title: string, other: string) => app.act({ type: "task.swap", taskId: app.task(title).id, withId: app.task(other).id });
    return { app, swap };
  };

  it("shows the boxes in the order they were moved into, and undo puts them back", () => {
    const { app, swap } = board();

    swap("Update CV", "Gym bag");
    expect(titles(app)).toEqual(["Update CV", "Call the bank", "Gym bag"]);

    app.act({ type: "undo" });
    expect(titles(app)).toEqual(["Gym bag", "Call the bank", "Update CV"]);
  });

  it("shows a newly picked task last", () => {
    const { app, swap } = board();
    swap("Update CV", "Gym bag");

    pickedTask(app, "Water flosser");

    expect(titles(app).at(-1)).toBe("Water flosser");
  });

  it("keeps starred boxes above the others, whatever is moved", () => {
    const { app, swap } = board();
    app.act({ type: "task.star", taskId: app.task("Update CV").id, starred: true });
    expect(titles(app)[0]).toBe("Update CV");

    expect(() => swap("Gym bag", "Update CV")).toThrow("Starred tasks stay above the others");

    expect(titles(app)[0]).toBe("Update CV");
  });

  it("tells the Reorder list which tasks are starred, so each can be starred or unstarred there", () => {
    const { app } = board();
    const press = (title: string) => {
      const row = dashboard(app).order.find((t) => t.title === title)!;
      app.act({ type: "task.star", taskId: row.id, starred: !row.starred });
    };
    const listed = () => dashboard(app).order.map((t) => [t.title, t.starred]);

    press("Update CV");
    expect(listed()).toEqual([["Update CV", true], ["Gym bag", false], ["Call the bank", false]]);

    press("Update CV");
    expect(listed()).toEqual([["Update CV", false], ["Gym bag", false], ["Call the bank", false]]);
  });

  it("orders starred boxes among themselves", () => {
    const { app, swap } = board();
    app.act({ type: "task.star", taskId: app.task("Gym bag").id, starred: true });
    app.act({ type: "task.star", taskId: app.task("Update CV").id, starred: true });

    swap("Gym bag", "Update CV");

    expect(titles(app)).toEqual(["Gym bag", "Update CV", "Call the bank"]);
  });

  it("moves a finished task to finished today", () => {
    const app = world();
    app.given("Call the bank", { picked: true });
    app.finishStep("Call the bank", "Call the bank");

    expect(titles(app)).toEqual([]);
    expect(dashboard(app).finished.map((t) => t.title)).toEqual(["Call the bank"]);
  });

  it("adds a step between two places from the dashboard", () => {
    const app = world();
    app.given("Fix the gate", { steps: ["Video", "Buy latch"], ordered: true, strict: true, picked: true });
    app.finishStep("Fix the gate", "Video");
    const [first, second] = dashboard(app).boxes[0].places;

    app.act({ type: "step.add", taskId: app.task("Fix the gate").id, title: "Measure the gap", ...between(first, second)! });

    expect(app.states("Fix the gate")).toEqual({ Video: "done", "Buy latch": "locked", "Measure the gap": "ready" });
  });

  it("offers no place to add in front of work that is under way", () => {
    const app = world();
    app.given("Fix the gate", { steps: ["Video", "Buy latch"], ordered: true, picked: true });
    app.finishStep("Fix the gate", "Video");
    app.act({ type: "step.wait", taskId: app.task("Fix the gate").id, stepId: app.step("Fix the gate", "Buy latch").id });
    const [first, second] = dashboard(app).boxes[0].places;

    expect(between(first, second)).toBeNull();
  });

  it("marks a picked-up task untouched for three days", () => {
    const app = world();
    pickedTask(app, "Gym bag");

    expect(dashboard(app, "2026-12-24").boxes[0].untouched).toBeNull();
    expect(dashboard(app, "2026-12-25").boxes[0].untouched).toBe(3);
  });
});

describe("step map window", () => {
  it("shows the last finished step, the current one and two ahead", () => {
    const view = onScreen(longTask(["A", "B", "C"]));

    expect(view.titles).toEqual(["C", "D", "E", "F"]);
    expect(dashboard(longTask(["A", "B", "C"])).boxes[0].current).toBe(3);
  });

  it("moves along as steps are finished", () => {
    expect(onScreen(longTask(["A", "B", "C", "D"])).titles).toEqual(["D", "E", "F", "G"]);
  });

  it("looks ahead and back with the arrows, and returns to the current step", () => {
    const app = longTask(["A", "B", "C"]);
    const start = onScreen(app);

    expect(onScreen(app, start.next).titles).toEqual(["E", "F", "G", "H"]);
    expect(onScreen(app, start.previous).titles).toEqual(["A", "B", "C", "D"]);
    expect(onScreen(app, start.previous).away).toBe(true);
    expect(onScreen(app, null)).toMatchObject({ away: false, titles: ["C", "D", "E", "F"] });
  });

  it("starts at the current step when nothing is done", () => {
    const view = onScreen(longTask([]));

    expect(view.titles).toEqual(["A", "B", "C", "D"]);
    expect(view.previous).toBeNull();
  });

  it("stacks side-by-side steps in one place", () => {
    const app = world();
    app.given("Trip", { steps: ["A", "B", "C"], picked: true });
    app.connect("Trip", "A", "B");
    app.connect("Trip", "A", "C");
    app.finishStep("Trip", "A");

    expect(onScreen(app).titles).toEqual(["A", "B+C"]);
  });

  it("gives steps with no order a place each, four at a time, with no link between them", () => {
    const app = world();
    app.given("Trip", { steps: LETTERS, picked: true });
    const [first, second] = dashboard(app).boxes[0].places;

    expect(onScreen(app).titles).toEqual(["A", "B", "C", "D"]);
    expect(onScreen(app, onScreen(app).next).titles).toEqual(["C", "D", "E", "F"]);
    expect(between(first, second)).toBeNull();
  });

  it("keeps the row when one step is added after all the unordered ones", () => {
    const app = world();
    app.given("Trip", { steps: ["A", "B", "C"], picked: true });
    const { id, lastSteps } = dashboard(app).boxes[0];
    app.act({ type: "step.add", taskId: id, title: "D", after: lastSteps, before: [] });

    expect(onScreen(app).titles).toEqual(["A", "B", "C", "D"]);
  });

  it("puts the start of an ordered run next to the step that follows it", () => {
    const app = world();
    app.given("Trip", { steps: ["A", "B", "C"], picked: true });
    app.connect("Trip", "A", "B");

    expect(onScreen(app).titles).toEqual(["C", "A", "B"]);
  });

  it("shows a finished step and the next one as work moves on", () => {
    const app = world();
    app.given("Fix the gate", { steps: ["Video", "Buy latch"], ordered: true, picked: true });
    app.finishStep("Fix the gate", "Video");

    expect(dashboard(app).boxes[0].places.flat().map((n) => [n.title, n.state])).toEqual([
      ["Video", "done"],
      ["Buy latch", "ready"],
    ]);
  });
});
