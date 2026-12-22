import { describe, expect, it } from "vitest";
import { presentBacklog } from "@/modules/tasks/backlog/backlog-presenter";
import { presentDashboard } from "@/modules/tasks/dashboard/dashboard-presenter";
import { presentWindow } from "@/modules/tasks/detail-window/window-presenter";
import { world } from "../world";

const TODAY = "2026-12-22";

type World = ReturnType<typeof world>;

const window = (app: World, task: string, step?: string) =>
  presentWindow(app.state, TODAY, { taskId: app.task(task).id, stepId: step ? app.step(task, step).id : null })!;
const texts = (app: World, task: string, step?: string) => window(app, task, step).comments.map((c) => c.text);
const comment = (app: World, task: string, step: string | null, text: string, day = TODAY) =>
  app.act({ type: "task.addComment", taskId: app.task(task).id, stepId: step ? app.step(task, step).id : null, text }, day);

function order() {
  const app = world();
  app.given("Place order", { steps: ["Call Ravi", "Send order"], ordered: true, picked: true });
  comment(app, "Place order", "Call Ravi", "He wants the old invoice", "2026-12-21");
  return app;
}

describe("comments", () => {
  it("lists a step's comments newest first, with their time", () => {
    const app = order();

    comment(app, "Place order", "Call Ravi", "  Sent the invoice  ");

    expect(window(app, "Place order", "Call Ravi").comments.map((c) => [c.text, c.at.slice(0, 10)])).toEqual([
      ["Sent the invoice", TODAY],
      ["He wants the old invoice", "2026-12-21"],
    ]);
  });

  it("keeps a task's comments apart from its steps'", () => {
    const app = order();

    comment(app, "Place order", null, "Budget approved");

    expect(texts(app, "Place order")).toEqual(["Budget approved"]);
  });

  it("refuses an empty comment", () => {
    expect(() => comment(order(), "Place order", null, "   ")).toThrow("A comment needs some words");
  });

  it("edits and deletes a comment, and undo brings it back", () => {
    const app = order();
    const ids = () => ({ taskId: app.task("Place order").id, commentId: window(app, "Place order", "Call Ravi").comments[0].id });

    app.act({ type: "task.editComment", ...ids(), text: "He wants both invoices" });
    expect(window(app, "Place order", "Call Ravi").comments[0]).toMatchObject({ text: "He wants both invoices", edited: true });

    app.act({ type: "task.deleteComment", ...ids() });
    expect(texts(app, "Place order", "Call Ravi")).toEqual([]);

    app.act({ type: "undo" });
    expect(texts(app, "Place order", "Call Ravi")).toEqual(["He wants both invoices"]);
  });

  it("stays with a loose step that is picked up and put back", () => {
    const app = world();
    app.given("Renew passport");
    comment(app, "Renew passport", null, "Photos done");

    app.act({ type: "task.pickUp", taskId: app.task("Renew passport").id });
    expect(texts(app, "Renew passport")).toEqual(["Photos done"]);
    comment(app, "Renew passport", "Renew passport", "Form sent");
    app.act({ type: "task.putBack", taskId: app.task("Renew passport").id });

    expect(app.task("Renew passport").steps).toEqual([]);
    expect(texts(app, "Renew passport")).toEqual(["Form sent", "Photos done"]);
  });

  it("leaves with a step removed from its task", () => {
    const app = order();

    app.act({ type: "step.release", taskId: app.task("Place order").id, stepId: app.step("Place order", "Call Ravi").id });

    expect(texts(app, "Call Ravi")).toEqual(["He wants the old invoice"]);
  });

  it("counts a task's own comments on its dashboard box", () => {
    const app = order();

    comment(app, "Place order", null, "Budget approved");

    expect(presentDashboard(app.state, TODAY, 0).boxes[0].comments).toBe(1);
  });

  it("is counted on the backlog row and the dashboard card, and found by search", () => {
    const app = order();
    comment(app, "Place order", "Call Ravi", "Sent the invoice");

    const found = presentBacklog(app.state, TODAY, { search: "old invoice" }).groups.flatMap((g) => g.rows);
    const card = presentDashboard(app.state, TODAY, 0).boxes[0].places.flat()[0];

    expect(found.map((r) => [r.title, r.comments])).toEqual([["Call Ravi", 2]]);
    expect(card.comments).toBe(2);
  });
});
