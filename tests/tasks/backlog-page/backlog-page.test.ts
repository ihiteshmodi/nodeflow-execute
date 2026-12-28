import { describe, expect, it } from "vitest";
import { clearedFilters, statusSummary, toggleStatus } from "@/modules/tasks/backlog/backlog-filters";
import { presentBacklog, type Sort } from "@/modules/tasks/backlog/backlog-presenter";
import { existingSteps, newItem, stepFor } from "@/modules/tasks/backlog/new-item";
import { presentDashboard } from "@/modules/tasks/dashboard/dashboard-presenter";
import type { ItemStatus } from "@/modules/tasks/domain/task";
import { world } from "../world";

const TODAY = "2026-12-22";

type World = ReturnType<typeof world>;

const view = (app: World, options: Parameters<typeof presentBacklog>[2] = {}) => presentBacklog(app.state, TODAY, options);
const rows = (app: World, options: Parameters<typeof presentBacklog>[2] = {}) => view(app, options).groups.flatMap((g) => g.rows);
const titles = (app: World, options: Parameters<typeof presentBacklog>[2] = {}) => rows(app, options).map((r) => r.title);
const setStatus = (app: World, title: string, status: "waiting" | "blocked" | "done", note?: string) =>
  app.act({ type: "tasks.setStatus", taskId: app.task(title).id, stepId: null, status, note });

function fourStatuses() {
  const app = world();
  for (const title of ["Open one", "Waiting one", "Blocked one", "Done one"]) app.given(title);
  setStatus(app, "Waiting one", "waiting");
  setStatus(app, "Blocked one", "blocked", "Office closed");
  setStatus(app, "Done one", "done");
  return app;
}

describe("backlog page", () => {
  it("counts the open tasks and steps of the pool", () => {
    const app = world();
    app.given("Trip", { steps: ["A", "B", "C"] });
    app.given("Party", { steps: ["D"] });
    app.given("Loose");

    expect(view(app, { group: "focus" }).totals).toEqual({ tasks: 2, steps: 5 });
  });

  it.each<[string, ItemStatus[] | undefined, string[]]>([
    ["everything not done to start with", undefined, ["Blocked one", "Open one", "Waiting one"]],
    ["only open", ["open"], ["Open one"]],
    ["only waiting", ["waiting"], ["Waiting one"]],
    ["only blocked", ["blocked"], ["Blocked one"]],
    ["only done", ["done"], ["Done one"]],
    ["several at once", ["blocked", "done"], ["Blocked one", "Done one"]],
    ["everything when nothing is ticked", [], ["Blocked one", "Done one", "Open one", "Waiting one"]],
  ])("shows %s", (_, statuses, expected) => {
    expect(titles(fourStatuses(), { statuses, sort: "name" })).toEqual(expected);
  });

  it("shows why a row is blocked", () => {
    expect(rows(fourStatuses(), { statuses: ["blocked"] })[0]).toMatchObject({ status: "blocked", reason: "Office closed" });
  });

  // "Trip" holds "Book" and the task "Packing".
  function nested() {
    const app = world();
    app.given("Trip", { steps: ["Book"] });
    app.given("Packing", { steps: ["Shirts"] });
    app.act({ type: "step.take", taskId: app.task("Trip").id, sourceId: app.task("Packing").id, sourceStepId: null, after: [], before: [] });
    return app;
  }

  it("does not list a finished task twice when its parent is listed", () => {
    const app = nested();
    app.finishStep("Packing", "Shirts");

    expect(titles(app, { section: "tasks", statuses: [] })).toEqual(["Trip"]);
    expect(titles(app, { section: "tasks", statuses: ["done"] })).toEqual(["Packing"]);
  });

  it("lists an inner task on its own when its parent is filtered out", () => {
    const app = nested();
    app.act({ type: "tasks.setStatus", taskId: app.task("Trip").id, stepId: app.step("Trip", "Book").id, status: "blocked" });

    expect(titles(app, { section: "tasks", statuses: ["open"] })).toEqual(["Packing"]);
  });

  it.each<[Sort, string[]]>([
    ["time", ["Charlie", "Alpha", "Bravo"]],
    ["name", ["Alpha", "Bravo", "Charlie"]],
    ["recent", ["Bravo", "Alpha", "Charlie"]],
  ])("sorts by %s", (sort, expected) => {
    const app = world();
    for (const title of ["Charlie", "Alpha", "Bravo"]) app.given(title);
    const time = (title: string, minutes: number) =>
      app.act({ type: "tasks.setMinutes", items: [{ taskId: app.task(title).id, stepId: null }], minutes });
    time("Alpha", 30);
    time("Charlie", 5);

    expect(titles(app, { sort })).toEqual(expected);
  });

  it("keeps single steps out of the Tasks view and its count", () => {
    const app = world();
    app.given("Trip", { steps: ["A", "B"] });
    app.given("Update CV", { picked: true });
    app.given("Call bank", { picked: true });
    app.act({ type: "tasks.setStatus", taskId: app.task("Call bank").id, stepId: app.task("Call bank").steps[0].id, status: "done" });

    expect(titles(app, { section: "tasks", statuses: [] })).toEqual(["Trip"]);
    expect(view(app).totals.tasks).toBe(1);
    expect(titles(app)).toContain("Update CV");
  });

  it("shows only the steps on the dashboard, those of its tasks included", () => {
    const app = nested();
    app.given("Update CV", { picked: true });
    app.given("Call bank");
    app.given("Party", { steps: ["Buy cake"] });
    app.act({ type: "task.pickUp", taskId: app.task("Trip").id });

    expect(titles(app, { onDashboard: true, sort: "name" })).toEqual(["Book", "Shirts", "Update CV"]);
  });

  it("shows only the tasks on the dashboard", () => {
    const app = nested();
    app.given("Party", { steps: ["Buy cake"] });
    app.act({ type: "task.pickUp", taskId: app.task("Trip").id });

    expect(titles(app, { section: "tasks", onDashboard: true })).toEqual(["Trip"]);
  });

  it("lists a smaller task that is on the dashboard while the one holding it is not", () => {
    const app = nested();
    app.act({ type: "task.pickUp", taskId: app.task("Packing").id });

    expect(titles(app, { section: "tasks", onDashboard: true })).toEqual(["Packing"]);
  });

  it("works out a task's status from its steps", () => {
    const app = world();
    app.given("Trip", { steps: ["A", "B"] });
    app.act({ type: "tasks.setStatus", taskId: app.task("Trip").id, stepId: app.step("Trip", "A").id, status: "blocked" });

    expect(rows(app, { section: "tasks" })[0]).toMatchObject({ status: "blocked", task: true });
  });

  it("gives the dashboard switch to loose steps and tasks, not to steps inside a task", () => {
    const app = world();
    app.given("Trip", { steps: ["A"], picked: true });
    app.given("Update CV", { picked: true });

    expect(rows(app).map((r) => [r.title, r.switchable, r.picked])).toEqual(
      expect.arrayContaining([
        ["A", false, true],
        ["Update CV", true, true],
      ]),
    );
  });

  it("shows how long a picked-up row has been idle", () => {
    const app = world();
    app.given("Gym bag", { picked: true });

    const later = presentBacklog(app.state, "2026-12-26").groups[0].rows[0];

    expect(later.idle).toBe(4);
  });
});

describe("backlog filters", () => {
  it("ticks and unticks a status", () => {
    expect(toggleStatus(["open"], "done")).toEqual(["open", "done"]);
    expect(toggleStatus(["open", "done"], "open")).toEqual(["done"]);
  });

  it.each<[ItemStatus[], string]>([
    [[], "All"],
    [["done", "wontdo", "blocked", "waiting", "open"], "All"],
    [["blocked", "open", "waiting"], "Not done"],
    [["done", "open"], "Open, Done"],
    [["blocked"], "Blocked"],
    [["done", "open", "blocked"], "3 ticked"],
  ])("names the ticks %j as %s", (statuses, name) => {
    expect(statusSummary(statuses)).toBe(name);
  });

  it("shows everything, done too, after Clear all", () => {
    const app = fourStatuses();

    expect(titles(app, { ...clearedFilters, sort: "name" })).toEqual(["Blocked one", "Done one", "Open one", "Waiting one"]);
  });
});

describe("new task or step", () => {
  const draft = { title: "Host dinner", category: "Home", steps: [], when: null, date: "", repeat: "none" as const, days: [], monthDay: 1 };

  it("adds a single step when no steps are added", () => {
    const app = world();

    app.act(newItem(draft, TODAY));

    expect(app.task("Host dinner")).toMatchObject({ category: "Home", steps: [] });
  });

  it("makes a task from the added steps, in that order", () => {
    const app = world();

    app.act(newItem({ ...draft, steps: [{ title: "Buy" }, { title: "Cook" }] }, TODAY));

    expect(app.states("Host dinner")).toEqual({ Buy: "ready", Cook: "ready" });
    expect(app.step("Host dinner", "Cook").dependsOn).toEqual([app.step("Host dinner", "Buy").id]);
  });

  it("offers existing unfinished steps, saying which task holds them", () => {
    const app = world();
    app.given("Buy latch");
    app.given("Buy rope", { picked: true });
    app.given("Buy paint");
    app.act({ type: "task.finish", taskId: app.task("Buy paint").id });
    app.given("Trip", { steps: ["Buy tickets", "Pack"] });

    const offered = existingSteps(app.state, "buy", []);

    expect(offered.map((s) => [s.title, s.from])).toEqual([
      ["Buy latch", null],
      ["Buy rope", null],
      ["Buy tickets", "Trip"],
    ]);
    expect(existingSteps(app.state, "buy", offered.slice(0, 2)).map((s) => s.title)).toEqual(["Buy tickets"]);
  });

  it("picks the existing step when its exact name is typed, else adds a new one", () => {
    const app = world();
    app.given("Buy latch");

    expect(stepFor(app.state, " buy LATCH ", [])).toMatchObject({ title: "Buy latch", ref: { stepId: null } });
    expect(stepFor(app.state, "Buy a latch", [])).toEqual({ title: "Buy a latch" });
    expect(stepFor(app.state, "  ", [])).toBeNull();
  });

  it("moves existing steps into the new task, mixed with new ones", () => {
    const app = world();
    app.given("Trip", { steps: ["Save reels", "Book"], picked: true });
    const [reels] = existingSteps(app.state, "reels", []);

    app.act(newItem({ ...draft, title: "Spiti", steps: [{ title: "Pack" }, reels] }, TODAY));

    expect(app.task("Spiti").steps.map((s) => s.title)).toEqual(["Pack", "Save reels"]);
    expect(app.task("Trip").steps.map((s) => s.title)).toEqual(["Book"]);
    expect(app.task("Spiti").pickedOn).toBe(TODAY);
  });

  it("dates it for tomorrow", () => {
    const app = world();

    app.act(newItem({ ...draft, when: "tomorrow" }, TODAY));

    expect(app.task("Host dinner").scheduledFor).toBe("2026-12-23");
  });

  it("is not on the dashboard", () => {
    const app = world();

    app.act(newItem(draft, TODAY));

    expect(presentDashboard(app.state, TODAY, 0).boxes).toEqual([]);
  });
});
