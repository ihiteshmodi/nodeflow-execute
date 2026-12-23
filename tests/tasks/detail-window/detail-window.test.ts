import { describe, expect, it } from "vitest";
import { presentBacklog } from "@/modules/tasks/backlog/backlog-presenter";
import { repeatChoiceOf } from "@/modules/tasks/backlog/repeat-options";
import { presentDashboard } from "@/modules/tasks/dashboard/dashboard-presenter";
import { itemActions, moveTargets, moveToNewTask, moveToTask, newTaskName, pendingSave, presentWindow, type ItemFields } from "@/modules/tasks/detail-window/window-presenter";
import { createUiStore, type UiStore } from "@/shared/client/ui-store";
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

describe("going back", () => {
  const trip = { taskId: "trip", stepId: null };
  const train = { taskId: "trip", stepId: "train" };
  const shown = (ui: UiStore) => {
    const { panel, history } = ui.store.get();
    return { panel, canGoBack: history.length > 0 };
  };
  function openedFromTrip() {
    const ui = createUiStore();
    ui.openPanel(trip);
    ui.openInside(train);
    return ui;
  }

  it.each<[string, (ui: UiStore) => void]>([
    ["Back", (ui) => ui.back()],
    ["the task's name", (ui) => ui.backTo(trip)],
  ])("returns from a step to its task with %s", (_control, press) => {
    const ui = openedFromTrip();
    expect(shown(ui)).toEqual({ panel: train, canGoBack: true });

    press(ui);

    expect(shown(ui)).toEqual({ panel: trip, canGoBack: false });
  });

  it("has nowhere to go back to after closing and opening a step from a page", () => {
    const ui = openedFromTrip();

    ui.openPanel(null);
    ui.openPanel(train);

    expect(shown(ui)).toEqual({ panel: train, canGoBack: false });
  });

  it("returns to the place the task was left at, with its finished steps still unfolded", () => {
    const ui = createUiStore();
    ui.openPanel(trip);
    ui.scrolled(420);
    ui.unfold(true);

    ui.openInside(train);
    expect(ui.store.get().panel).toEqual(train);
    ui.scrolled(50);
    ui.back();

    expect(ui.store.get().panel).toEqual({ ...trip, scroll: 420, unfolded: true });
  });

  it("opens a window at the top after it was closed", () => {
    const ui = createUiStore();
    ui.openPanel(trip);
    ui.scrolled(420);

    ui.openPanel(null);
    ui.openPanel(trip);
    ui.openInside(train);
    ui.back();

    expect(ui.store.get().panel).toEqual(trip);
  });

  it("opens the task from a step that was opened from a page", () => {
    const ui = createUiStore();
    ui.openPanel(train);

    ui.backTo(trip);

    expect(shown(ui)).toEqual({ panel: trip, canGoBack: false });
  });
});

describe("steps that hold something", () => {
  const holds = (app: World, task: string) =>
    Object.fromEntries(window(app, task).steps.map(({ title, notes, links, comments }) => [title, { notes, links, comments }]));
  const nothing = { notes: false, links: 0, comments: 0 };

  it("marks a step with its notes, links and comments, and leaves an empty one unmarked", () => {
    const app = world();
    app.given("Trip", { steps: ["Book train", "Pack"] });
    const ids = { taskId: app.task("Trip").id, stepId: app.step("Trip", "Book train").id };
    app.act({ type: "step.update", ...ids, title: "Book train", details: "Window seat", links: ["https://irctc.co.in"] });
    app.act({ type: "task.addComment", ...ids, text: "Checked fares" });
    app.act({ type: "task.addComment", ...ids, text: "Waiting for dates" });

    expect(holds(app, "Trip")).toEqual({ "Book train": { notes: true, links: 1, comments: 2 }, Pack: nothing });
  });

  it("marks a step that is a task of its own from that task", () => {
    const app = world();
    app.given("Trip", { steps: ["Pack"] });
    app.given("Visas", { steps: ["Photo", "Form"] });
    app.act({ type: "task.update", taskId: app.task("Visas").id, title: "Visas", category: "Home", details: "Apply early", links: [] });
    app.act({ type: "step.take", taskId: app.task("Trip").id, sourceId: app.task("Visas").id, sourceStepId: null, after: [], before: [] });

    expect(holds(app, "Trip")).toEqual({ Pack: nothing, Visas: { ...nothing, notes: true } });
  });
});

describe("move to task", () => {
  function advisor() {
    const app = world();
    app.given("Build a Hormozi advisor", { steps: ["Read", "Compile"], ordered: true });
    app.given("Finish Alex");
    return app;
  }
  const offered = (app: World, task: string, search: string) => moveTargets(app.state, app.task(task).id, search).map((t) => t.title);
  const moveInto = (app: World, target: string, task: string, step?: string) =>
    app.act(moveToTask(app.state, app.task(target).id, app.task(task).id, window(app, task, step).stepId));

  it.each(["in the backlog", "on the dashboard"])("makes a single step that is %s the last step, notes and all", (where) => {
    const app = advisor();
    const id = app.task("Finish Alex").id;
    app.act({ type: "task.update", taskId: id, title: "Finish Alex", category: "Home", details: "Ask Jeff", links: ["https://a.example"] });
    if (where === "on the dashboard") app.act({ type: "task.pickUp", taskId: id });

    moveInto(app, "Build a Hormozi advisor", "Finish Alex");

    const steps = app.task("Build a Hormozi advisor").steps;
    expect(steps.map((s) => s.title)).toEqual(["Read", "Compile", "Finish Alex"]);
    expect(steps[2]).toMatchObject({ details: "Ask Jeff", links: ["https://a.example"] });
    expect(steps[2].subtaskId).toBeUndefined();
    expect(app.state.tasks.map((t) => t.title)).toEqual(["Build a Hormozi advisor"]);
  });

  it("offers only unfinished tasks, not single steps or the item itself", () => {
    const app = advisor();
    app.given("Watch Hormozi video", { picked: true });
    app.given("Old Hormozi notes", { steps: ["A", "B"] });
    app.finishStep("Old Hormozi notes", "A");
    app.finishStep("Old Hormozi notes", "B");

    expect(offered(app, "Finish Alex", "hormozi")).toEqual(["Build a Hormozi advisor"]);
    expect(offered(app, "Build a Hormozi advisor", "hormozi")).toEqual([]);
  });

  it("offers the tasks with the word in their name before those matched by category", () => {
    const app = advisor();
    app.given("Kashmir trip", { category: "Trips Spiti", steps: ["Pack"] });
    app.given("Spiti trip", { category: "Trips Spiti", steps: ["Book"] });

    expect(offered(app, "Finish Alex", "spiti")).toEqual(["Spiti trip", "Kashmir trip"]);
  });

  it("moves a step from one task to another", () => {
    const app = world();
    app.given("Trip", { steps: ["Save reels", "Book"] });
    app.given("Spiti trip", { steps: ["Pack"] });

    moveInto(app, "Spiti trip", "Trip", "Save reels");

    expect(app.task("Spiti trip").steps.map((s) => s.title)).toEqual(["Pack", "Save reels"]);
    expect(app.task("Trip").steps.map((s) => s.title)).toEqual(["Book"]);
  });
});

describe("create the task while moving", () => {
  const create = (app: World, title: string, task: string, step?: string) =>
    app.act(moveToNewTask(app.task(task).id, window(app, task, step).stepId, title));
  const boxTitles = (app: World) => presentDashboard(app.state, TODAY, 0).boxes.map((b) => b.title);

  it.each([
    ["in the backlog", []],
    ["on the dashboard", ["Exercise app"]],
  ])("holds the step that was %s, with its notes, and one undo takes it back", (where, boxes) => {
    const app = world();
    app.given("Exercise app update", { category: "Health" });
    const id = app.task("Exercise app update").id;
    app.act({ type: "task.update", taskId: id, title: "Exercise app update", category: "Health", details: "Fix the timer", links: [] });
    if (where === "on the dashboard") app.act({ type: "task.pickUp", taskId: id });

    create(app, "Exercise app", "Exercise app update");

    expect(app.task("Exercise app")).toMatchObject({ category: "Health", steps: [{ title: "Exercise app update", details: "Fix the timer", state: "ready" }] });
    expect(boxTitles(app)).toEqual(boxes);

    app.act({ type: "undo" });
    expect(app.state.tasks.map((t) => t.title)).toEqual(["Exercise app update"]);
  });

  it("puts the new task's box last", () => {
    const app = world();
    app.given("Trip", { steps: ["Book"], picked: true });
    app.given("Exercise app update", { picked: true });

    create(app, "Exercise app", "Exercise app update");

    expect(boxTitles(app)).toEqual(["Trip", "Exercise app"]);
  });

  it("takes a step out of the task it was in", () => {
    const app = world();
    app.given("Trip", { steps: ["Save reels", "Book"] });

    create(app, "Spiti trip", "Trip", "Save reels");

    expect(app.task("Spiti trip").steps.map((s) => s.title)).toEqual(["Save reels"]);
    expect(app.task("Trip").steps.map((s) => s.title)).toEqual(["Book"]);
  });

  it("refuses the step's own name, which would make it a single step", () => {
    const app = world();
    app.given("Exercise app update");

    expect(() => create(app, "Exercise app update", "Exercise app update")).toThrow(/different from its step/);
  });

  it.each([
    ["Exercise", "Exercise"],
    ["  Exercise app  ", "Exercise app"],
    ["build a hormozi advisor", null],
    ["exercise app update", null],
    ["   ", null],
  ])("offers to create from %j: %j", (typed, offered) => {
    const app = world();
    app.given("Build a Hormozi advisor", { steps: ["Read"] });
    app.given("Exercise routine", { steps: ["Stretch"] });

    expect(newTaskName(app.state, "Exercise app update", typed)).toBe(offered);
  });
});

function trip() {
  const app = world();
  app.given("Trip", { category: "Travel", steps: ["Pick dates", "Book train", "Pack"], ordered: true, strict: true, picked: true });
  return app;
}

function dinner() {
  const app = world();
  app.given("Host dinner", { steps: ["Buy groceries", "Clean house", "Cook"], strict: true, picked: true });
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
