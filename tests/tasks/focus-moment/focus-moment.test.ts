import { beforeEach, describe, expect, it } from "vitest";
import { presentDashboard } from "@/modules/tasks/dashboard/dashboard-presenter";
import { cardClarity, covers, shownBoxes, tickedOnBoard, type FocusKind } from "@/modules/tasks/focus-moment/focus-moment";
import { createUiStore } from "@/shared/client/ui-store";
import { memory } from "../memory";
import { world } from "../world";

const STEPS = ["Write CV", "Send CV", "Follow up", "Interview prep", "Offer"];

describe("Focus moment", () => {
  let app: ReturnType<typeof world>;

  // What each card of a task looks like while Focus moment is on.
  function cards(taskTitle: string) {
    const box = presentDashboard(app.state, "2026-12-22", 0).boxes.find((b) => b.title === taskTitle)!;
    const clarity = cardClarity(box.places);
    return Object.fromEntries(box.places.flat().map((n) => [n.title, clarity[n.stepId]]));
  }
  const ids = (step: string) => ({ taskId: app.task("Job Hunt").id, stepId: app.step("Job Hunt", step).id });

  beforeEach(() => {
    app = world();
    app.given("Job Hunt", { steps: STEPS, ordered: true, picked: true });
    app.given("Trip", { steps: ["Book train", "Book hotel"], ordered: true, picked: true });
    app.finishStep("Job Hunt", "Write CV");
    app.act({ type: "step.wait", ...ids("Send CV") });
  });

  it("is off until it is started", () => {
    expect(createUiStore().store.get().focus).toBeNull();
  });

  it("covers every task when none is ticked", () => {
    const ui = createUiStore();

    ui.startFocus([]);

    const focus = ui.store.get().focus!;
    expect([app.task("Job Hunt").id, app.task("Trip").id].map((id) => covers(focus, id))).toEqual([true, true]);
  });

  it("covers only the ticked tasks", () => {
    const hunt = app.task("Job Hunt").id;

    expect([covers([hunt], hunt), covers([hunt], app.task("Trip").id)]).toEqual([true, false]);
  });

  it("keeps the live cards clear, the next one faint and the rest blurred", () => {
    expect(cards("Job Hunt")).toEqual({
      "Write CV": "blurred",
      "Send CV": "clear",
      "Follow up": "clear",
      "Interview prep": "faint",
      Offer: "blurred",
    });
    expect(cards("Trip")).toEqual({ "Book train": "clear", "Book hotel": "faint" });
  });

  it("moves the clear card on when a step is done", () => {
    app.finishStep("Job Hunt", "Follow up");

    expect(cards("Job Hunt")).toMatchObject({ "Follow up": "blurred", "Interview prep": "clear", Offer: "faint" });
  });

  it("keeps a waiting card clear and brings up the next one", () => {
    app.act({ type: "step.wait", ...ids("Follow up") });

    expect(cards("Job Hunt")).toMatchObject({ "Send CV": "clear", "Follow up": "clear", "Interview prep": "clear", Offer: "faint" });
  });

  it("keeps a blocked card clear", () => {
    app.act({ type: "tasks.setStatus", status: "blocked", ...ids("Offer"), note: "no reply" });

    expect(cards("Job Hunt").Offer).toBe("clear");
  });

  it("points at one card to do now in a task with no order", () => {
    app.given("Health cover", { steps: ["Compare plans", "Call agent", "Pay"], picked: true });

    expect(cards("Health cover")).toEqual({ "Compare plans": "clear", "Call agent": "faint", Pay: "blurred" });
  });

  it("points at the card after the stuck ones when nothing can be done now", () => {
    app.act({ type: "step.wait", taskId: app.task("Trip").id, stepId: app.step("Trip", "Book train").id });
    app.act({ type: "tasks.setStatus", status: "blocked", taskId: app.task("Trip").id, stepId: app.step("Trip", "Book hotel").id, note: "full" });

    expect(cards("Trip")).toEqual({ "Book train": "clear", "Book hotel": "clear" });
  });

  it("keeps a card clear while the task inside it has something waiting", () => {
    app.given("Visa", { steps: ["Apply"] });
    app.act({ type: "step.take", taskId: app.task("Job Hunt").id, sourceId: app.task("Visa").id, sourceStepId: null, after: [app.step("Job Hunt", "Offer").id], before: [] });
    app.act({ type: "step.wait", taskId: app.task("Visa").id, stepId: app.step("Visa", "Apply").id });

    expect(cards("Job Hunt").Visa).toBe("clear");
  });

  it("keeps a task ticked after focus ends and after opening the app again, until it is unticked", () => {
    const saved = memory();
    const ui = createUiStore(saved);
    ui.tick("hunt", true);
    ui.startFocus(["hunt"]);
    ui.endFocus();
    const reopened = createUiStore(saved);
    reopened.restore();
    expect(reopened.store.get().ticked).toEqual(["hunt"]);

    reopened.tick("hunt", false);
    const again = createUiStore(saved);
    again.restore();

    expect(again.store.get().ticked).toEqual([]);
  });

  it("unticks every task at once", () => {
    const saved = memory();
    const ui = createUiStore(saved);
    ui.tick("hunt", true);
    ui.tick("trip", true);

    ui.clearTicks();
    const reopened = createUiStore(saved);
    reopened.restore();

    expect([ui.store.get().ticked, reopened.store.get().ticked]).toEqual([[], []]);
  });

  it("starts on the ticked tasks that are on the board, so one that left it covers all", () => {
    const board = () => presentDashboard(app.state, "2026-12-22", 0).order;
    const trip = app.task("Trip").id;
    expect(tickedOnBoard([trip], board())).toEqual([trip]);

    app.act({ type: "task.putBack", taskId: trip });

    expect(tickedOnBoard([trip], board())).toEqual([]);
  });

  it.each<[string, FocusKind, string[] | null, string[]]>([
    ["filter, one ticked", "filter", ["Trip"], ["Trip"]],
    ["filter, none ticked", "filter", [], ["Job Hunt", "Trip"]],
    ["filter, off", "filter", null, ["Job Hunt", "Trip"]],
    ["blur, one ticked", "blur", ["Trip"], ["Job Hunt", "Trip"]],
  ])("keeps the right tasks on the board for %s", (_case, kind, ticked, shown) => {
    const boxes = presentDashboard(app.state, "2026-12-22", 0).boxes;
    const focus = ticked && ticked.map((title) => app.task(title).id);

    expect(shownBoxes(boxes, focus, kind).map((b) => b.title)).toEqual(shown);
  });

  it("starts as Blur and remembers the pick after the app is opened again", () => {
    const saved = memory();
    const ui = createUiStore(saved);
    expect(ui.store.get().focusKind).toBe("blur");

    ui.setFocusKind("filter");
    const reopened = createUiStore(saved);
    reopened.restore();

    expect(reopened.store.get().focusKind).toBe("filter");
  });

  it("stays on after the app is opened again, until it is ended", () => {
    const saved = memory();
    createUiStore(saved).startFocus(["task-1"]);
    const reopened = createUiStore(saved);
    reopened.restore();
    expect(reopened.store.get().focus).toEqual(["task-1"]);

    reopened.endFocus();
    const again = createUiStore(saved);
    again.restore();

    expect(again.store.get().focus).toBeNull();
  });
});
