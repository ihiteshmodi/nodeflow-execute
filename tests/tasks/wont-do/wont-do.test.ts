import { describe, expect, it } from "vitest";
import { presentAnalytics } from "@/modules/analytics/analytics-presenter";
import { statusSummary } from "@/modules/tasks/backlog/backlog-filters";
import { presentBacklog } from "@/modules/tasks/backlog/backlog-presenter";
import { presentDashboard } from "@/modules/tasks/dashboard/dashboard-presenter";
import type { ItemStatus } from "@/modules/tasks/domain/task";
import { canChoose } from "@/modules/tasks/status-labels";
import { world } from "../world";

const TODAY = "2026-12-22";
const NOW = Date.parse("2026-12-22T11:00:00.000Z");

type World = ReturnType<typeof world>;

const dashboard = (app: World) => presentDashboard(app.state, TODAY, NOW);
const onBoard = (app: World) => dashboard(app).boxes.map((b) => b.title);
const listed = (app: World, statuses?: ItemStatus[], section: "steps" | "tasks" = "steps") =>
  presentBacklog(app.state, TODAY, { section, statuses }).groups.flatMap((g) => g.rows);

function setStatus(app: World, task: string, step: string | null, status: ItemStatus) {
  const stepId = step === null ? null : app.step(task, step).id;
  app.act({ type: "tasks.setStatus", taskId: app.task(task).id, stepId, status });
}

const giveUp = (app: World, step: string | null) => setStatus(app, "Trip", step, "wontdo");

function trip(options: { strict?: boolean } = {}) {
  const app = world();
  app.given("Trip", { steps: ["Pick dates", "Book train", "Pack"], ordered: true, picked: true, ...options });
  return app;
}

describe("a task with steps given up", () => {
  it("leaves the dashboard when every step is done or won't do, and counts as done", () => {
    const app = trip();
    app.finishStep("Trip", "Pick dates");

    giveUp(app, "Book train");
    giveUp(app, "Pack");

    expect(onBoard(app)).toEqual([]);
    expect(dashboard(app).finished).toMatchObject([{ title: "Trip", wontDo: false }]);
  });

  it("is won't do when nothing was done", () => {
    const app = trip();

    for (const step of ["Pick dates", "Book train", "Pack"]) giveUp(app, step);

    expect(onBoard(app)).toEqual([]);
    expect(dashboard(app).finished).toMatchObject([{ title: "Trip", wontDo: true }]);
    expect(listed(app, ["wontdo"], "tasks")).toMatchObject([{ title: "Trip", status: "wontdo" }]);
  });

  it("counts done and given up steps apart while others are open", () => {
    const app = trip();
    app.finishStep("Trip", "Pick dates");

    giveUp(app, "Book train");

    expect(dashboard(app).boxes[0]).toMatchObject({ done: 1, skipped: 1, total: 3 });
    expect(app.states("Trip")).toMatchObject({ "Book train": "wontdo", Pack: "ready" });
  });

  it("holds nothing back, even for a step that needs the earlier ones", () => {
    const app = trip({ strict: true });

    giveUp(app, "Pick dates");
    giveUp(app, "Book train");

    expect(app.states("Trip")).toMatchObject({ Pack: "ready" });
  });
});

describe("giving up a whole task", () => {
  it("gives up the open steps and keeps the done ones", () => {
    const app = trip();
    app.finishStep("Trip", "Pick dates");

    giveUp(app, null);

    expect(app.states("Trip")).toEqual({ "Pick dates": "done", "Book train": "wontdo", Pack: "wontdo" });
    expect(onBoard(app)).toEqual([]);
  });

  it("gives up the tasks it holds too", () => {
    const app = trip();
    app.given("Visa", { steps: ["Fill form", "Post it"] });
    app.act({ type: "step.take", taskId: app.task("Trip").id, sourceId: app.task("Visa").id, sourceStepId: null, after: [], before: [] });

    giveUp(app, null);

    expect(app.states("Visa")).toEqual({ "Fill form": "wontdo", "Post it": "wontdo" });
    expect(app.states("Trip")).toMatchObject({ Visa: "wontdo" });
    expect(app.task("Trip").wontDo).toBe(true);
  });

  it("brings back what was given up when reopened", () => {
    const app = trip();
    app.finishStep("Trip", "Pick dates");
    giveUp(app, null);

    app.act({ type: "task.reopen", taskId: app.task("Trip").id });

    expect(app.states("Trip")).toEqual({ "Pick dates": "done", "Book train": "ready", Pack: "ready" });
    expect(onBoard(app)).toEqual(["Trip"]);
  });
});

describe("a loose step given up", () => {
  const passport = () => {
    const app = world();
    app.given("Renew passport");
    setStatus(app, "Renew passport", null, "wontdo");
    return app;
  };

  it("is listed only when asked for", () => {
    const app = passport();

    expect(listed(app)).toEqual([]);
    expect(listed(app, ["wontdo"])).toMatchObject([{ title: "Renew passport", status: "wontdo" }]);
  });

  it("can turn out to have been done after all", () => {
    const app = passport();

    setStatus(app, "Renew passport", null, "done");

    expect(listed(app, ["done"])).toMatchObject([{ status: "done" }]);
  });

  it("goes back to the backlog when set to open", () => {
    const app = passport();

    setStatus(app, "Renew passport", null, "open");

    expect(listed(app)).toMatchObject([{ status: "open" }]);
  });
});

describe("changing your mind", () => {
  it("opens a given up step again", () => {
    const app = trip();
    giveUp(app, "Book train");

    setStatus(app, "Trip", "Book train", "open");

    expect(app.states("Trip")).toMatchObject({ "Book train": "ready" });
  });

  it("can give up a step that was marked done", () => {
    const app = trip();
    app.finishStep("Trip", "Pick dates");

    giveUp(app, "Pick dates");

    expect(app.states("Trip")).toMatchObject({ "Pick dates": "wontdo" });
  });

  it.each(["waiting", "blocked"] as const)("refuses to set a given up step to %s", (status) => {
    const app = trip();
    giveUp(app, "Book train");

    expect(() => setStatus(app, "Trip", "Book train", status)).toThrow(/won't do. Set it to Open first/);
  });
});

describe("a repeating item given up", () => {
  const plants = () => {
    const app = world();
    app.act({ type: "task.add", title: "Water plants", category: "Home", repeat: { kind: "every_day" } });
    app.act({ type: "task.pickUp", taskId: app.task("Water plants").id });
    setStatus(app, "Water plants", "Water plants", "wontdo");
    return app;
  };

  it("is skipped this time and comes back open", () => {
    expect(plants().task("Water plants")).toMatchObject({ steps: [], doneOn: null, pickedOn: null, scheduledFor: "2026-12-23" });
  });

  it("does not count as finished today", () => {
    expect(dashboard(plants()).finished).toEqual([]);
  });
});

describe("analytics", () => {
  it("does not count given up work", () => {
    const app = trip();
    app.finishStep("Trip", "Pick dates");
    giveUp(app, "Book train");
    giveUp(app, "Pack");
    app.given("Renew passport");
    setStatus(app, "Renew passport", null, "wontdo");

    const today = presentAnalytics(app.state, [], TODAY).finished.days.at(-1);

    expect(today).toMatchObject({ steps: 1, tasks: 1 });
  });
});

describe("the status choices", () => {
  it.each([
    { from: "open", to: "wontdo", hasSteps: true, offered: true },
    { from: "open", to: "done", hasSteps: true, offered: false },
    { from: "open", to: "blocked", hasSteps: true, offered: false },
    { from: "done", to: "wontdo", hasSteps: true, offered: false },
    { from: "wontdo", to: "open", hasSteps: true, offered: true },
    { from: "done", to: "wontdo", hasSteps: false, offered: true },
    { from: "wontdo", to: "waiting", hasSteps: false, offered: false },
  ] as const)("offers $to from $from (task with steps: $hasSteps): $offered", ({ from, to, hasSteps, offered }) => {
    expect(canChoose(from, to, hasSteps)).toBe(offered);
  });

  it("does not call a filter with Won't do ticked \"Not done\"", () => {
    expect(statusSummary(["open", "waiting", "wontdo"])).toBe("3 ticked");
  });
});
