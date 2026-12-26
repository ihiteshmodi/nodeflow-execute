import { describe, expect, it } from "vitest";
import { presentBacklog, type BacklogSection } from "@/modules/tasks/backlog/backlog-presenter";
import { canAdd, newItem, type ItemKind, type NewItemDraft } from "@/modules/tasks/backlog/new-item";
import { presentDashboard } from "@/modules/tasks/dashboard/dashboard-presenter";
import { presentWindow } from "@/modules/tasks/detail-window/window-presenter";
import { world } from "../world";

const TODAY = "2026-12-22";
const NAME = "Plan Goa trip";

const draft: NewItemDraft = { kind: null, title: NAME, category: "Trips", steps: [], when: null, date: "", repeat: "none", days: [], monthDay: 1 };

function added(kind: ItemKind, steps: string[] = []) {
  const app = world();
  app.act(newItem({ ...draft, kind, steps: steps.map((title) => ({ title })) }, TODAY));
  return app;
}

type World = ReturnType<typeof added>;

const listed = (app: World, section: BacklogSection) =>
  presentBacklog(app.state, TODAY, { section }).groups.flatMap((g) => g.rows.map((r) => r.title));
const board = (app: World) => presentDashboard(app.state, TODAY, 0);
const window = (app: World, title = NAME) => presentWindow(app.state, TODAY, { taskId: app.task(title).id, stepId: null })!;
const id = (app: World) => app.task(NAME).id;
const isEmptyTask = (app: World) => {
  expect(listed(app, "tasks")).toContain(NAME);
  expect(listed(app, "steps")).not.toContain(NAME);
  expect(app.task(NAME).steps).toEqual([]);
};

describe("task or step", () => {
  it.each<[ItemKind | null, boolean]>([
    [null, false],
    ["task", true],
    ["step", true],
  ])("can add a named item picked as %s: %s", (kind, expected) => {
    expect(canAdd({ ...draft, kind })).toBe(expected);
  });

  it("saves a task with no steps as a task, not a step or a quick win", () => {
    const app = added("task");

    isEmptyTask(app);
    expect(board(app).quickWins.all).toEqual([]);
    expect(window(app)).toMatchObject({ mode: "task", steps: [] });
  });

  it("saves a step as a step", () => {
    const app = added("step", ["Ignored"]);

    expect(listed(app, "steps")).toEqual([NAME]);
    expect(listed(app, "tasks")).toEqual([]);
  });

  it.each<ItemKind>(["task", "step"])("keeps the description typed while adding a %s", (kind) => {
    const app = world();

    app.act(newItem({ ...draft, kind, details: "Ask about the card limit\nbefore Friday" }, TODAY));

    expect(window(app).details).toBe("Ask about the card limit\nbefore Friday");
  });

  it("gives an empty task a box on the dashboard, and keeps it a task when put back", () => {
    const app = added("task");

    app.act({ type: "task.pickUp", taskId: id(app) });
    expect(board(app).boxes).toMatchObject([{ title: NAME, total: 0, places: [] }]);

    app.act({ type: "task.putBack", taskId: id(app) });
    isEmptyTask(app);
  });

  it.each(["step.delete", "step.release"] as const)("keeps the task when its last step goes by %s", (type) => {
    const app = added("task", ["Book flights"]);

    app.act({ type, taskId: id(app), stepId: app.step(NAME, "Book flights").id });

    isEmptyTask(app);
  });

  it("keeps the task when its last step is moved to another", () => {
    const app = added("task", ["Book flights"]);
    app.given("Errands", { steps: ["Post letter"] });

    app.act({ type: "step.take", taskId: app.task("Errands").id, sourceId: id(app), sourceStepId: app.step(NAME, "Book flights").id, after: [], before: [] });

    isEmptyTask(app);
  });

  it("can be marked done and reopened with no steps", () => {
    const app = added("task");

    app.act({ type: "task.finish", taskId: id(app) });
    expect(app.task(NAME).doneOn).toBe(TODAY);

    app.act({ type: "task.reopen", taskId: id(app) });
    expect(app.task(NAME).doneOn).toBeNull();
    expect(listed(app, "tasks")).toEqual([NAME]);
  });

  it("is finished by Done on the card that stands for it, and the holding task keeps its place when it goes", () => {
    const app = added("task");
    app.given("Trip", { steps: ["Pack"] });
    app.act({ type: "step.take", taskId: app.task("Trip").id, sourceId: id(app), sourceStepId: null, after: [], before: [] });

    app.act({ type: "step.finish", taskId: app.task("Trip").id, stepId: app.step("Trip", NAME).id });

    expect(app.task(NAME).doneOn).toBe(TODAY);
    expect(app.step("Trip", NAME).state).toBe("done");
  });

  function step() {
    const app = added("step");
    app.act({ type: "task.update", taskId: id(app), title: NAME, category: "Trips", details: "In March", links: [] });
    app.act({ type: "task.addComment", taskId: id(app), stepId: null, text: "Ask Ravi" });
    return app;
  }

  it.each(["in the backlog", "on the dashboard"])("makes a step %s into a task, keeping its notes and comment", (where) => {
    const app = step();
    if (where === "on the dashboard") app.act({ type: "task.pickUp", taskId: id(app) });

    app.act({ type: "task.fromStep", taskId: id(app) });

    isEmptyTask(app);
    expect(window(app)).toMatchObject({ mode: "task", details: "In March", comments: [{ text: "Ask Ravi" }] });
  });

  it.each(["waiting", "blocked"] as const)("will not make a %s step into a task", (status) => {
    const app = step();
    app.act({ type: "tasks.setStatus", taskId: id(app), stepId: null, status });

    expect(() => app.act({ type: "task.fromStep", taskId: id(app) })).toThrow("Set it to Open first");
  });
});
