import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { presentAnalytics } from "@/modules/analytics/analytics-presenter";
import { readStateFile } from "@/modules/state/state-file";
import { presentBacklog } from "@/modules/tasks/backlog/backlog-presenter";
import { addable, presentDashboard } from "@/modules/tasks/dashboard/dashboard-presenter";
import { taskStatus } from "@/modules/tasks/domain/task";
import { boxSlots, VISIBLE_PLACES } from "@/modules/tasks/task-map/step-places";
import { world } from "../world";

const TODAY = "2026-12-22";
type World = ReturnType<typeof world>;

const loose = (...titles: string[]) => {
  const app = world();
  for (const title of titles) app.given(title);
  return app;
};
const backlogSteps = () => loose("Watch repair video", "Buy latch", "Install latch");

const make = (app: World, title: string, ...steps: string[]) =>
  app.act({ type: "task.make", title, sourceIds: steps.map((s) => app.task(s).id) });
const pickUp = (app: World, title: string) => app.act({ type: "task.pickUp", taskId: app.task(title).id });
const boxes = (app: World) => presentDashboard(app.state, TODAY, 0).boxes;
const section = (app: World, name: "steps" | "tasks", done = false) =>
  presentBacklog(app.state, TODAY, { section: name, statuses: done ? ["done"] : undefined }).groups.flatMap((g) => g.rows);
const inOrder = (app: World, task: string) => boxes(app).find((b) => b.title === task)!.places.map((p) => p.map((n) => n.title));

// Picks a candidate the way the "+ step" box does, as the last step of a task.
function addFromBacklog(app: World, task: string, step: string) {
  const box = boxes(app).find((b) => b.title === task)!;
  const found = addable(app.state, box.id, step).find((c) => c.title === step)!;
  app.act({ type: "step.take", taskId: box.id, sourceId: found.sourceId, sourceStepId: found.sourceStepId, after: box.lastSteps, before: [] });
  return found;
}

describe("steps and tasks", () => {
  it("keeps every step listed in the backlog, labelled with its task", () => {
    const app = backlogSteps();
    make(app, "Fix the gate", "Buy latch");

    expect(section(app, "steps").map((r) => [r.title, r.taskTitle])).toEqual(
      expect.arrayContaining([
        ["Watch repair video", null],
        ["Buy latch", "Fix the gate"],
        ["Install latch", null],
      ]),
    );
    expect(section(app, "steps")).toHaveLength(3);
  });

  it("creates a task from several steps, in the order chosen", () => {
    const app = backlogSteps();
    make(app, "Fix the gate", "Watch repair video", "Buy latch");

    expect(section(app, "tasks")).toEqual([expect.objectContaining({ title: "Fix the gate", steps: 2 })]);
    expect(app.states("Fix the gate")).toEqual({ "Watch repair video": "ready", "Buy latch": "ready" });
    expect(app.step("Fix the gate", "Buy latch").dependsOn).toEqual([app.step("Fix the gate", "Watch repair video").id]);
  });

  it("creates a task from one step", () => {
    const app = backlogSteps();
    make(app, "Gate latch", "Buy latch");

    expect(app.task("Gate latch").steps.map((s) => s.title)).toEqual(["Buy latch"]);
  });

  it("refuses a task with no steps", () => {
    expect(() => backlogSteps().act({ type: "task.make", title: "Fix the gate", sourceIds: [] })).toThrow(/at least one step/);
  });

  it("refuses a step that already belongs to a task", () => {
    const app = backlogSteps();
    make(app, "Fix the gate", "Buy latch");

    expect(() => make(app, "Shopping", "Fix the gate")).toThrow(/already belongs/);
  });

  it("adds a backlog step as the next step", () => {
    const app = backlogSteps();
    make(app, "Fix the gate", "Buy latch");
    pickUp(app, "Fix the gate");

    const found = addFromBacklog(app, "Fix the gate", "Install latch");

    expect(found.from).toBeNull();
    expect(inOrder(app, "Fix the gate")).toEqual([["Buy latch"], ["Install latch"]]);
    expect(app.state.tasks.map((t) => t.title)).not.toContain("Install latch");
  });

  it("lists a typed next step in the Steps section", () => {
    const app = backlogSteps();
    make(app, "Fix the gate", "Buy latch");
    pickUp(app, "Fix the gate");

    const [box] = boxes(app);
    app.act({ type: "step.add", taskId: box.id, title: "Measure the gap", after: box.lastSteps, before: [] });

    expect(section(app, "steps")).toContainEqual(expect.objectContaining({ title: "Measure the gap", taskTitle: "Fix the gate" }));
  });

  it("moves a step over from another task and drops the emptied one", () => {
    const app = world();
    app.given("Winter outfits", { steps: ["Sort jackets"], picked: true });
    app.given("Photo spots", { steps: ["Ask about poses"], picked: true });

    const found = addFromBacklog(app, "Winter outfits", "Ask about poses");

    expect(found.from).toBe("Photo spots");
    expect(boxes(app).map((b) => b.title)).toEqual(["Winter outfits"]);
    expect(inOrder(app, "Winter outfits")).toEqual([["Sort jackets"], ["Ask about poses"]]);
  });

  const offered = (app: World, search: string) => addable(app.state, app.task("Fix the gate").id, search).map((c) => c.title);

  it.each([
    ["meghalaya", ["Water gear for Meghalaya", "Book a cab", "Buy rubber socks"]],
    ["trips", ["Book a cab"]],
    ["water gear", ["Water gear for Meghalaya", "Buy rubber socks"]],
    ["lakshadweep", []],
  ])("offers the steps whose category or task name has %j", (search, titles) => {
    const app = loose("Fix the gate");
    app.given("Water gear for Meghalaya", { steps: ["Buy rubber socks"] });
    app.given("Book a cab", { category: "Trips Meghalaya" });

    expect(offered(app, search)).toEqual(titles);
  });

  it("offers steps with the word in their title first", () => {
    const app = loose("Fix the gate");
    app.given("Book a cab", { category: "Trips Meghalaya" });
    app.given("Photo spots", { steps: ["Ask about Meghalaya poses"] });

    expect(offered(app, "meghalaya")).toEqual(["Ask about Meghalaya poses", "Book a cab"]);
  });

  it("marks a step of a task done from the backlog, even one waiting on an earlier step", () => {
    const app = backlogSteps();
    make(app, "Fix the gate", "Buy latch", "Install latch");
    app.finishStep("Fix the gate", "Install latch");

    expect(section(app, "steps", true).map((r) => r.title)).toEqual(["Install latch"]);
    expect(section(app, "steps").map((r) => r.title)).toContain("Buy latch");
  });

  const filtered = (app: World, membership: "all" | "free" | "tasked", taskId?: string) =>
    presentBacklog(app.state, TODAY, { membership, taskId })
      .groups.flatMap((g) => g.rows.map((r) => r.title))
      .sort();

  it.each([
    ["free", ["Install latch", "Watch repair video"]],
    ["tasked", ["Buy latch"]],
    ["all", ["Buy latch", "Install latch", "Watch repair video"]],
  ] as const)("lists the %s steps", (membership, titles) => {
    const app = backlogSteps();
    make(app, "Fix the gate", "Buy latch");

    expect(filtered(app, membership)).toEqual(titles);
  });

  it("lists the steps of one chosen task, and offers the tasks to choose from", () => {
    const app = backlogSteps();
    make(app, "Fix the gate", "Buy latch");
    make(app, "Shopping", "Install latch");

    expect(filtered(app, "tasked", app.task("Shopping").id)).toEqual(["Install latch"]);
    expect(presentBacklog(app.state, TODAY, { membership: "tasked" }).tasks.map((t) => t.title)).toEqual(["Fix the gate", "Shopping"]);
  });

  it("counts a picked-up step on its own as not in a task", () => {
    const app = backlogSteps();
    pickUp(app, "Buy latch");

    expect(filtered(app, "free")).toContain("Buy latch");
  });

  it("deletes a step of a task from the backlog, and undo brings it back", () => {
    const app = backlogSteps();
    make(app, "Fix the gate", "Buy latch", "Install latch");
    const row = section(app, "steps").find((r) => r.title === "Buy latch")!;

    app.act({ type: "step.delete", taskId: row.taskId, stepId: row.stepId! });
    expect(filtered(app, "all")).toEqual(["Install latch", "Watch repair video"]);

    app.act({ type: "undo" });
    expect(filtered(app, "all")).toHaveLength(3);
  });

  it("shows a picked-up loose step in Quick wins, not as a task box", () => {
    const app = backlogSteps();
    pickUp(app, "Buy latch");

    expect(boxes(app)).toEqual([]);
    expect(presentDashboard(app.state, TODAY, 0).quickWins.picked.map((c) => c.title)).toEqual(["Buy latch"]);
  });

  it("returns a one-step task to a loose step when it is put back", () => {
    const app = backlogSteps();
    pickUp(app, "Buy latch");
    app.act({ type: "task.putBack", taskId: app.task("Buy latch").id });

    expect(section(app, "steps")).toContainEqual(expect.objectContaining({ title: "Buy latch", taskTitle: null }));
    expect(section(app, "tasks")).toEqual([]);
  });

  it("finishes a loose step from the backlog", () => {
    const app = backlogSteps();
    app.act({ type: "task.finish", taskId: app.task("Buy latch").id });

    expect(section(app, "steps", true).map((r) => r.title)).toEqual(["Buy latch"]);
  });

  it("removes a step from a task, leaving it loose with its notes", () => {
    const app = backlogSteps();
    make(app, "Fix the gate", "Buy latch", "Install latch");
    const task = app.task("Fix the gate");
    app.act({ type: "step.update", taskId: task.id, stepId: app.step("Fix the gate", "Buy latch").id, title: "Buy latch", details: "40 mm", links: [] });

    app.act({ type: "step.release", taskId: task.id, stepId: app.step("Fix the gate", "Buy latch").id });

    expect(app.task("Buy latch")).toMatchObject({ steps: [], category: "Home", details: "40 mm" });
    expect(app.states("Fix the gate")).toEqual({ "Install latch": "ready" });
  });

  it("renames a task without touching its step", () => {
    const app = world();
    app.given("Water flosser", { steps: ["Inspect the motor"], picked: true });
    const task = app.task("Water flosser");

    app.act({ type: "task.update", taskId: task.id, title: "Fix the water flosser", category: task.category, details: "", links: [] });

    expect(boxes(app)[0].title).toBe("Fix the water flosser");
    expect(app.states("Fix the water flosser")).toEqual({ "Inspect the motor": "ready" });
  });

  it("gives every task box four places, however many steps it has", () => {
    expect(boxSlots([["a"]])).toHaveLength(VISIBLE_PLACES);
    expect(boxSlots([["a"], ["b"], ["c"], ["d"]])).toHaveLength(VISIBLE_PLACES);
    expect(boxSlots([["a"]]).slice(1)).toEqual([null, null, null]);
  });

  it("converts saved picked-up entries without losing notes or links", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "upgrade-"));
    const file = path.join(dir, "state.json");
    const app = loose("Call the bank", "Water flosser");
    const saved = app.state.tasks.map((t) =>
      t.title === "Water flosser" ? { ...t, pickedOn: TODAY, details: "Old one", links: ["https://example.com"] } : t,
    );
    await writeFile(file, JSON.stringify({ ...app.state, tasks: saved }));

    const [bank, flosser] = readStateFile(file)!.tasks;
    await rm(dir, { recursive: true, force: true });

    expect(bank.steps).toEqual([]);
    expect(taskStatus(bank)).toBe("backlog");
    expect(flosser.steps).toEqual([expect.objectContaining({ title: "Water flosser", details: "Old one", links: ["https://example.com"], state: "ready" })]);
  });

  it("lists finished steps and tasks per day in Analytics", () => {
    const app = backlogSteps();
    make(app, "Fix the gate", "Buy latch");
    app.finishStep("Fix the gate", "Buy latch");
    app.act({ type: "task.finish", taskId: app.task("Install latch").id });

    const { finished } = presentAnalytics(app.state, [], TODAY);

    expect(finished.days.at(-1)).toMatchObject({ steps: 2, tasks: 1 });
    expect(finished.weeks.at(-1)).toMatchObject({ steps: 2, tasks: 1 });
  });
});
