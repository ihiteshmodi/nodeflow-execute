import { describe, expect, it } from "vitest";
import { presentDashboard } from "@/modules/tasks/dashboard/dashboard-presenter";
import { world } from "../world";

const TODAY = "2026-12-22";
const NOW = Date.parse("2026-12-22T11:00:00.000Z");

type World = ReturnType<typeof world>;

const dashboard = (app: World, filter: "all" | "blocked" = "all") => presentDashboard(app.state, TODAY, NOW, filter);
const card = (app: World, title: string) => dashboard(app).boxes[0].places.flat().find((n) => n.title === title)!;

function setStatus(app: World, task: string, step: string | null, status: "open" | "waiting" | "blocked" | "done", note?: string) {
  const stepId = step === null ? null : app.step(task, step).id;
  app.act({ type: "tasks.setStatus", taskId: app.task(task).id, stepId, status, note });
}

function trip() {
  const app = world();
  app.given("Trip", { steps: ["Pick dates", "Book train", "Pack", "Print tickets", "Charge camera"], ordered: true, picked: true });
  return app;
}

const block = (app: World, step: string, note?: string) => setStatus(app, "Trip", step, "blocked", note);

describe("blocking a step", () => {
  it("shows the step blocked, with its reason", () => {
    const app = trip();

    block(app, "Pick dates", "Ravi is on leave");

    expect(card(app, "Pick dates")).toMatchObject({ state: "blocked", stuckLabel: "blocked · Ravi is on leave" });
    expect(dashboard(app).boxes[0].blocked).toBe(1);
  });

  it("can block a step that is not next yet", () => {
    const app = trip();

    block(app, "Book train");

    expect(app.states("Trip")).toMatchObject({ "Pick dates": "ready", "Book train": "blocked" });
  });

  it.each(["blocked", "waiting"] as const)("lets the next step carry on past a %s one, and says so", (status) => {
    const app = trip();
    app.finishStep("Trip", "Pick dates");

    setStatus(app, "Trip", "Book train", status);

    expect(card(app, "Pack")).toMatchObject({ state: "ready", orderNote: `Book train still ${status}` });
  });

  it("holds a step that needs the earlier ones, naming what it needs", () => {
    const app = trip();
    app.finishStep("Trip", "Pick dates");
    app.act({ type: "step.setStrict", taskId: app.task("Trip").id, stepId: app.step("Trip", "Pack").id, strict: true });

    block(app, "Book train");

    expect(card(app, "Pack")).toMatchObject({ state: "locked", orderNote: "needs Book train" });
  });

  it("unblocks back to next", () => {
    const app = trip();
    block(app, "Pick dates");

    setStatus(app, "Trip", "Pick dates", "open");

    expect(app.states("Trip")).toMatchObject({ "Pick dates": "ready", "Book train": "locked" });
  });

  it("can finish a blocked step", () => {
    const app = trip();
    block(app, "Pick dates", "site down");

    setStatus(app, "Trip", "Pick dates", "done");

    expect(app.step("Trip", "Pick dates")).toMatchObject({ state: "done", note: undefined });
  });

  it("refuses to block a done step", () => {
    const app = trip();
    app.finishStep("Trip", "Pick dates");

    expect(() => block(app, "Pick dates")).toThrow(/done/);
  });

  it("allows a step to be added before a blocked one", () => {
    const app = world();
    app.given("Place order", { steps: ["Call Ravi"], picked: true });
    setStatus(app, "Place order", "Call Ravi", "blocked");

    app.act({ type: "step.add", taskId: app.task("Place order").id, title: "Email his assistant", after: [], before: [app.step("Place order", "Call Ravi").id] });

    expect(app.states("Place order")).toEqual({ "Call Ravi": "blocked", "Email his assistant": "ready" });
  });

  it("starts a repeating task fresh", () => {
    const app = world();
    app.act({ type: "task.add", title: "Water plants", category: "Home", repeat: { kind: "every_day" } });
    app.act({ type: "task.pickUp", taskId: app.task("Water plants").id });
    setStatus(app, "Water plants", "Water plants", "blocked");

    app.finishStep("Water plants", "Water plants");

    expect(app.task("Water plants")).toMatchObject({ steps: [], blocked: undefined });
  });

  it("counts blocked tasks and can show only those", () => {
    const app = trip();
    app.given("Gym bag", { picked: true });
    block(app, "Pick dates");

    expect(dashboard(app).counts.blocked).toBe(1);
    expect(dashboard(app, "blocked").boxes.map((b) => b.title)).toEqual(["Trip"]);
  });
});

describe("a loose step in the backlog", () => {
  const passport = () => {
    const app = world();
    app.given("Renew passport");
    setStatus(app, "Renew passport", null, "blocked", "Office closed");
    return app;
  };

  it("keeps its block when picked up", () => {
    const app = passport();

    app.act({ type: "task.pickUp", taskId: app.task("Renew passport").id });

    expect(app.step("Renew passport", "Renew passport")).toMatchObject({ state: "blocked", note: "Office closed" });
  });

  it("keeps its block when put back, as a loose step again", () => {
    const app = passport();
    app.act({ type: "task.pickUp", taskId: app.task("Renew passport").id });

    app.act({ type: "task.putBack", taskId: app.task("Renew passport").id });

    expect(app.task("Renew passport")).toMatchObject({ steps: [], blocked: { note: "Office closed" } });
  });

  it("is not a quick win while blocked", () => {
    expect(dashboard(passport()).quickWins.all).toEqual([]);
  });

  it("can join a task after unfinished steps while waiting", () => {
    const app = world();
    app.given("Order food");
    app.given("Call venue");
    setStatus(app, "Order food", null, "waiting", "quote");

    app.act({ type: "task.make", title: "Party", sourceIds: [app.task("Call venue").id, app.task("Order food").id] });

    expect(app.states("Party")).toEqual({ "Call venue": "ready", "Order food": "waiting" });
  });
});

describe("the dashboard box", () => {
  it("says there is more to see when open steps are left out of it", () => {
    const app = world();
    app.given("Trip", { steps: ["A", "B", "C", "D", "E", "F"], ordered: true, picked: true });
    setStatus(app, "Trip", "F", "blocked");

    const { home } = dashboard(app).boxes[0];

    expect(home.places.map((p) => p.nodes[0].title)).toEqual(["A", "B", "C", "F"]);
    expect(home.partial).toBe(true);
  });
  const stuckTrip = () => {
    const app = trip();
    app.finishStep("Trip", "Pick dates");
    block(app, "Book train", "Site is down");
    app.finishStep("Trip", "Pack");
    app.finishStep("Trip", "Print tickets");
    return app;
  };
  const home = (app: World) => dashboard(app).boxes[0].home;
  const shown = (app: World) => home(app).places.map((p) => p.nodes.map((n) => n.title).join("+"));

  it("shows the stuck step in place and only the last finished one", () => {
    const app = stuckTrip();

    expect(shown(app)).toEqual(["Book train", "Print tickets", "Charge camera"]);
    expect(home(app).places.map((p) => p.hiddenBefore)).toEqual([1, 1, 0]);
  });

  it("keeps the task until the stuck step is done", () => {
    const app = stuckTrip();
    app.finishStep("Trip", "Charge camera");

    expect(shown(app)).toEqual(["Book train", "Charge camera"]);
    expect(home(app).places.map((p) => p.hiddenBefore)).toEqual([1, 2]);
  });
});
