import { describe, expect, it } from "vitest";
import { presentAnalytics } from "@/modules/analytics/analytics-presenter";
import { readyTargets } from "@/modules/pomodoro/timer/targets";
import { presentBacklog } from "@/modules/tasks/backlog/backlog-presenter";
import { addable, pickable, presentDashboard } from "@/modules/tasks/dashboard/dashboard-presenter";
import { world } from "../world";

const TODAY = "2026-12-22";
const OUTER = "Job hunt";
const INNER = "Interview gaps";

function jobs() {
  const app = world();
  app.given(OUTER, { steps: ["Job portals"] });
  app.given(INNER, { steps: ["MCP server", "Evals"] });
  const put = (child: string, parent: string) =>
    app.act({ type: "step.take", taskId: app.task(parent).id, sourceId: app.task(child).id, sourceStepId: null, after: [], before: [] });
  put(INNER, OUTER);
  const card = () => ({ taskId: app.task(OUTER).id, stepId: app.step(OUTER, INNER).id });
  const cards = () => app.task(OUTER).steps.map((s) => s.title);
  const pickUp = (title: string) => app.act({ type: "task.pickUp", taskId: app.task(title).id });
  const box = (title: string) => presentDashboard(app.state, TODAY, 0).boxes.find((b) => b.title === title)!;
  const innerCard = () => box(OUTER).places.flat().find((n) => n.title === INNER)!;
  const finishInner = () => ["MCP server", "Evals"].forEach((s) => app.finishStep(INNER, s));
  return { app, put, card, cards, pickUp, box, innerCard, finishInner };
}

describe("tasks inside tasks", () => {
  it("shows the inner task as one card with its own progress and steps", () => {
    const { cards, pickUp, innerCard } = jobs();
    pickUp(OUTER);

    expect(cards()).toEqual(["Job portals", INNER]);
    expect(innerCard().subtask).toMatchObject({ done: 0, total: 2 });
    expect(innerCard().subtask!.places.flat().map((n) => n.title)).toEqual(["MCP server", "Evals"]);
  });

  it("marks the card done with the last inner step", () => {
    const { app, finishInner } = jobs();

    finishInner();

    expect(app.states(OUTER)[INNER]).toBe("done");
  });

  it("ticks everything inside when the card is marked done, and undo brings it back", () => {
    const { app, card } = jobs();

    app.act({ type: "step.finish", ...card() });
    expect(app.states(INNER)).toEqual({ "MCP server": "done", Evals: "done" });
    expect(app.states(OUTER)[INNER]).toBe("done");

    app.act({ type: "undo" });
    expect(app.states(INNER)).toEqual({ "MCP server": "ready", Evals: "ready" });
    expect(app.states(OUTER)[INNER]).toBe("ready");
  });

  it("finishes the outer task with its last card", () => {
    const { app, finishInner } = jobs();

    app.finishStep(OUTER, "Job portals");
    finishInner();

    expect(app.task(OUTER).doneOn).toBe(TODAY);
  });

  it.each(["inner step", "card", "outer task"])("reopens the card and the outer task when the %s is reopened", (what) => {
    const { app, card, finishInner } = jobs();
    app.finishStep(OUTER, "Job portals");
    finishInner();

    if (what === "inner step") app.act({ type: "step.reopen", taskId: app.task(INNER).id, stepId: app.step(INNER, "Evals").id });
    else if (what === "card") app.act({ type: "step.reopen", ...card() });
    else app.act({ type: "task.reopen", taskId: app.task(OUTER).id });

    expect(app.states(OUTER)[INNER]).toBe("ready");
    expect([app.task(OUTER).doneOn, app.task(INNER).doneOn]).toEqual([null, null]);
  });

  it.each([
    ["a task inside itself", OUTER, OUTER, /already/],
    ["a task inside an inner task", "Courses", INNER, /one level/],
    ["a task that holds a task inside another", OUTER, "Courses", /one level/],
    ["a task inside a second task", INNER, "Courses", /already/],
  ])("refuses to put %s", (_, child, parent, reason) => {
    const { app, put } = jobs();
    app.given("Courses", { steps: ["One", "Two"] });

    expect(() => put(child, parent)).toThrow(reason);
  });

  it("takes a task back out, steps and all", () => {
    const { app, card, cards } = jobs();

    app.act({ type: "step.release", ...card() });

    expect(cards()).toEqual(["Job portals"]);
    expect(app.task(INNER).steps).toHaveLength(2);
    expect(app.state.tasks.filter((t) => t.title === INNER)).toHaveLength(1);
  });

  it("drops the card of a deleted inner task", () => {
    const { app, cards } = jobs();

    app.act({ type: "task.delete", taskId: app.task(INNER).id });

    expect(cards()).toEqual(["Job portals"]);
  });

  it("picks an inner task up on its own, still inside its parent", () => {
    const { app, pickUp, box, cards } = jobs();
    expect(pickable(app.state, "gaps").map((t) => t.parent)).toEqual([OUTER]);

    pickUp(INNER);

    expect(box(INNER).parentTitle).toBe(OUTER);
    expect(cards()).toContain(INNER);
  });

  it("lets inner steps wait and be focused on while the outer task is picked up", () => {
    const { app, pickUp } = jobs();
    pickUp(OUTER);

    expect(readyTargets(app.state, TODAY).map((t) => t.label)).toEqual(["Job portals", "MCP server", "Evals"]);
    app.act({ type: "step.wait", taskId: app.task(INNER).id, stepId: app.step(INNER, "MCP server").id });
    expect(app.states(INNER)["MCP server"]).toBe("waiting");
  });

  it("lists inner steps with their path, and the inner task inside its parent", () => {
    const { app } = jobs();
    const rows = (section: "steps" | "tasks") => presentBacklog(app.state, TODAY, { section }).groups.flatMap((g) => g.rows);

    // Newest first is the default order.
    expect(rows("steps").map((r) => [r.title, r.taskTitle])).toEqual([
      ["MCP server", `${OUTER} › ${INNER}`],
      ["Evals", `${OUTER} › ${INNER}`],
      ["Job portals", OUTER],
    ]);
    expect(rows("tasks").map((r) => r.title)).toEqual([OUTER]);
    expect(rows("tasks")[0].inside.map((i) => [i.title, i.task?.inside.map((s) => s.title)])).toEqual([
      ["Job portals", undefined],
      [INNER, ["MCP server", "Evals"]],
    ]);
  });

  it("offers whole tasks in the + box, with their step count", () => {
    const { app } = jobs();
    app.given("Courses", { steps: ["One", "Two"] });

    expect(addable(app.state, app.task(OUTER).id, "cour")).toContainEqual(expect.objectContaining({ title: "Courses", sourceStepId: null, steps: 2 }));
    expect(addable(app.state, app.task(INNER).id, "cour").map((c) => c.title)).not.toContain("Courses");
  });

  it("does not count a card as a finished step of its own", () => {
    const { app, finishInner } = jobs();

    finishInner();

    expect(presentAnalytics(app.state, [], TODAY).finished.days.at(-1)).toMatchObject({ steps: 2 });
  });
});
