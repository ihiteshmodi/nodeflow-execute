import { describe, expect, it } from "vitest";
import { presentBacklog } from "@/modules/tasks/backlog/backlog-presenter";
import { repeatChoiceOf } from "@/modules/tasks/backlog/repeat-options";
import { presentDashboard } from "@/modules/tasks/dashboard/dashboard-presenter";
import { itemActions, pendingSave, presentWindow, type ItemFields } from "@/modules/tasks/detail-window/window-presenter";
import { world } from "../world";
import type { Recurrence } from "@/modules/execution/recurrence/recurrence";

const TODAY = "2026-12-22";

type World = ReturnType<typeof world>;

const window = (app: World, task: string, step?: string) =>
  presentWindow(app.state, TODAY, { taskId: app.task(task).id, stepId: step ? app.step(task, step).id : null })!;
const listed = (app: World, task: string) => window(app, task).steps.map((s) => s.title);
const move = (app: World, task: string, step: string, onto: string) =>
  app.act({ type: "step.move", taskId: app.task(task).id, stepId: app.step(task, step).id, ontoId: app.step(task, onto).id });
const boardRow = (app: World) => presentDashboard(app.state, TODAY, 0).boxes[0].places.flat().map((n) => n.title);

function trip() {
  const app = world();
  app.given("Trip", { category: "Travel", steps: ["Pick dates", "Book train", "Pack"], ordered: true, picked: true });
  return app;
}

function dinner() {
  const app = world();
  app.given("Host dinner", { steps: ["Buy groceries", "Clean house", "Cook"], picked: true });
  app.connect("Host dinner", "Buy groceries", "Cook");
  app.connect("Host dinner", "Clean house", "Cook");
  return app;
}

describe("task window", () => {
  it("shows where the task sits and its numbered steps", () => {
    expect(window(trip(), "Trip")).toMatchObject({
      mode: "task",
      category: "Travel",
      title: "Trip",
      steps: [
        { number: 1, title: "Pick dates", pill: "Ready" },
        { number: 2, title: "Book train", pill: "Locked" },
        { number: 3, title: "Pack", pill: "Locked" },
      ],
    });
  });

  it("shows a step of a task on its own", () => {
    expect(window(trip(), "Trip", "Book train")).toMatchObject({ mode: "step", taskTitle: "Trip", title: "Book train", status: "open" });
  });

  it.each([
    ["in the backlog", false],
    ["picked up", true],
  ])("treats a single step %s as one thing", (_, picked) => {
    const app = world();
    app.given("Call the bank", { picked });

    expect(window(app, "Call the bank")).toMatchObject({ mode: "single", title: "Call the bank", steps: [] });
  });

  it("folds away older finished steps, keeping the last one", () => {
    const app = trip();
    app.finishStep("Trip", "Pick dates");
    app.finishStep("Trip", "Book train");

    const { steps } = window(app, "Trip");

    expect(steps.map((s) => [s.title, s.folded])).toEqual([
      ["Pick dates", true],
      ["Book train", false],
      ["Pack", false],
    ]);
  });
});

describe("dragging a step", () => {
  it("moves it up a line, and the dashboard follows", () => {
    const app = trip();

    move(app, "Trip", "Pack", "Pick dates");

    expect(listed(app, "Trip")).toEqual(["Pack", "Pick dates", "Book train"]);
    expect(boardRow(app)).toEqual(["Pack", "Pick dates", "Book train"]);
    expect(app.states("Trip")).toMatchObject({ Pack: "ready", "Pick dates": "locked" });
  });

  it("keeps the shape when steps are side by side", () => {
    const app = dinner();

    move(app, "Host dinner", "Cook", "Buy groceries");

    expect(listed(app, "Host dinner")).toEqual(["Cook", "Buy groceries", "Clean house"]);
    expect(app.states("Host dinner")).toEqual({ Cook: "ready", "Buy groceries": "ready", "Clean house": "locked" });
  });

  it("leaves a done step where it is", () => {
    const app = trip();
    app.finishStep("Trip", "Pick dates");

    expect(() => move(app, "Trip", "Pack", "Pick dates")).toThrow(/stays where it is/);
  });

  it("skips over a done step", () => {
    const app = trip();
    app.finishStep("Trip", "Book train");

    move(app, "Trip", "Pack", "Pick dates");

    expect(listed(app, "Trip")).toEqual(["Pack", "Book train", "Pick dates"]);
  });
});

describe("saving from the window", () => {
  // Saves what was typed over what the window showed.
  const save = (app: World, task: string, typed: Partial<ItemFields>) => {
    const { taskId, stepId, title, details, links, category } = window(app, task);
    const saved = { title, details, links, category };
    for (const action of itemActions(app.state, taskId, stepId, { ...saved, ...typed }, saved)) app.act(action);
  };

  it("renames a single step and its backlog entry together", () => {
    const app = world();
    app.given("Call the bank", { picked: true });

    save(app, "Call the bank", { title: "Call the new bank" });

    expect(app.task("Call the new bank").steps.map((s) => s.title)).toEqual(["Call the new bank"]);
  });

  it("keeps a new name when the category changes with it", () => {
    const app = world();
    app.given("Call the bank", { picked: true });

    save(app, "Call the bank", { title: "Ring the bank", category: "Money" });

    expect(app.task("Ring the bank")).toMatchObject({ category: "Money", steps: [expect.objectContaining({ title: "Ring the bank" })] });
  });

  // A one-step task can hold notes of its own as well as on its step, as older saves did.
  const withOldNotes = () => {
    const app = world();
    app.given("Call the bank", { picked: true });
    app.act({ type: "task.update", taskId: app.task("Call the bank").id, title: "Call the bank", category: "Home", details: "Ask for Priya", links: ["https://bank.example"] });
    return app;
  };

  it("shows the notes and links a single step was given on its task", () => {
    expect(window(withOldNotes(), "Call the bank")).toMatchObject({ details: "Ask for Priya", links: ["https://bank.example"] });
  });

  it("does not bring removed notes back when the single step is put back", () => {
    const app = withOldNotes();

    save(app, "Call the bank", { details: "", links: [] });
    app.act({ type: "task.putBack", taskId: app.task("Call the bank").id });

    expect(app.task("Call the bank")).toMatchObject({ details: "", links: [] });
  });

  it("lists a picked-up loose step under its new category", () => {
    const app = world();
    app.given("Call the bank", { picked: true });

    save(app, "Call the bank", { category: "Money" });

    expect(presentBacklog(app.state, TODAY).groups.map((g) => g.category)).toEqual(["Money"]);
  });

  it("refuses a link that is not a web address", () => {
    expect(() => save(trip(), "Trip", { links: ["my notes"] })).toThrow(/http/);
  });

  it("sends only what was changed", () => {
    const saved = { title: "Trip", details: "" };

    expect(pendingSave(saved, {})).toBeNull();
    expect(pendingSave(saved, { title: "Trip" })).toBeNull();
    expect(pendingSave(saved, { details: "Window seat" })).toEqual({ title: "Trip", details: "Window seat" });
  });

  it("dates an existing item and repeats it", () => {
    const app = world();
    app.given("Water plants");

    app.act({ type: "task.schedule", taskId: app.task("Water plants").id, scheduledFor: null, repeat: { kind: "every_day" } });

    expect(window(app, "Water plants").schedule).toMatchObject({ scheduledFor: TODAY, repeat: "every_day" });
  });

  it("refuses to repeat a task that holds another", () => {
    const app = trip();
    app.given("Visas", { steps: ["Photo"] });
    app.act({ type: "step.take", taskId: app.task("Trip").id, sourceId: app.task("Visas").id, sourceStepId: null, after: [], before: [] });

    expect(() => app.act({ type: "task.schedule", taskId: app.task("Trip").id, scheduledFor: null, repeat: { kind: "every_day" } })).toThrow(/repeating/);
  });
});

describe("repeat choice of a saved rule", () => {
  it.each<[Recurrence | null, string]>([
    [null, "none"],
    [{ kind: "every_day" }, "every_day"],
    [{ kind: "weekdays", days: [1, 2, 3, 4, 5] }, "weekdays"],
    [{ kind: "weekdays", days: [6, 0] }, "weekends"],
    [{ kind: "weekdays", days: [3] }, "weekly"],
    [{ kind: "weekdays", days: [1, 3] }, "days"],
    [{ kind: "monthly", dayOfMonth: 5 }, "monthly"],
    [{ kind: "every_other_day", anchor: TODAY }, "every_other_day"],
  ])("reads %j as %s", (rule, choice) => {
    expect(repeatChoiceOf(rule).option).toBe(choice);
  });
});
