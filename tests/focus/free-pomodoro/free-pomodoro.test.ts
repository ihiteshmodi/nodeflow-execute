import { describe, expect, it } from "vitest";
import { freeTarget, resolveTarget } from "@/modules/pomodoro/timer/targets";
import { createPomodoroTimer } from "@/modules/pomodoro/timer/timer-controller";
import { emptyState } from "@/modules/state/app-state";
import { createFakeGateway } from "@/shared/client/fake-app-gateway";

function setup() {
  const gateway = createFakeGateway();
  let now = Date.parse("2026-12-22T09:00:00");
  const timer = createPomodoroTimer({
    now: () => now,
    logSession: gateway.logSession,
    chime: () => {},
    storage: { load: () => null, save: () => {}, loadUnsaved: () => [], saveUnsaved: () => {} },
    durations: () => ({ focus: 25, break: 5, quick: 2 }),
    resolveTarget: (chosen) => resolveTarget(emptyState(), "2026-12-22", chosen),
  });
  async function runToTheEnd() {
    timer.start();
    now += 25 * 60_000;
    await timer.tick();
  }
  return { gateway, timer, runToTheEnd };
}

describe("free Pomodoro", () => {
  it.each([
    { name: "Help a neighbour", category: "Home", logged: "Home" },
    { name: "Read an article", category: "", logged: "Uncategorized" },
  ])("logs '$name' under $logged", async ({ name, category, logged }) => {
    const app = setup();
    app.timer.attach(freeTarget(name, category)!);
    await app.runToTheEnd();

    expect(await app.gateway.loadSessions()).toEqual([expect.objectContaining({ label: name, category: logged, completed: true })]);
  });

  it("does not start without a name", async () => {
    const app = setup();
    expect(freeTarget("   ", "Home")).toBeNull();

    app.timer.start();

    expect(app.timer.store.get().timer.startedAt).toBeNull();
  });
});
