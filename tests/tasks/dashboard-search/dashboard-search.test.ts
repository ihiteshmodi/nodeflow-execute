import { beforeEach, describe, expect, it } from "vitest";
import { searchBoard } from "@/modules/tasks/dashboard/dashboard-presenter";
import { createUiStore } from "@/shared/client/ui-store";
import { world } from "../world";

const TODAY = "2026-12-22";

describe("Search the dashboard", () => {
  let app: ReturnType<typeof world>;

  const search = (words: string) => searchBoard(app.state, TODAY, 0, words);
  const listed = (words: string) => {
    const found = search(words);
    return [...found.tasks, ...found.wins].map((line) => line.title);
  };

  beforeEach(() => {
    app = world();
    app.given("Office work reports", { steps: ["Send figures"], picked: true });
    app.given("Meghalaya trip", { category: "Travel", steps: ["Book hotel"], picked: true });
    app.given("Buy milk", { picked: true });
    app.given("Sell bike", { steps: ["Take photos"] });
  });

  it("lists all that is on the board when nothing is typed", () => {
    expect(listed("")).toEqual(["Office work reports", "Meghalaya trip", "Buy milk"]);
    expect(search("").wins.map((w) => w.title)).toEqual(["Buy milk"]);
  });

  it.each([
    ["office", "Office work reports"],
    ["MEGHA", "Meghalaya trip"],
    ["travel", "Meghalaya trip"],
    ["hotel", "Meghalaya trip"],
    ["milk", "Buy milk"],
  ])("finds by %j", (words, title) => {
    expect(listed(words)).toEqual([title]);
  });

  it("puts name matches ahead of category matches", () => {
    app.given("Travel insurance", { picked: true, steps: ["Compare"] });

    expect(search("travel").tasks.map((t) => t.title)).toEqual(["Travel insurance", "Meghalaya trip"]);
  });

  it("says which step matched", () => {
    expect(search("hotel").tasks).toMatchObject([{ title: "Meghalaya trip", step: "Book hotel" }]);
    expect(search("megha").tasks).toMatchObject([{ step: null }]);
  });

  it("finds the outer task by a step of a task inside it", () => {
    app.given("Packing", { steps: ["Raincoat"] });
    app.act({ type: "step.take", taskId: app.task("Meghalaya trip").id, sourceId: app.task("Packing").id, sourceStepId: null, after: [], before: [] });

    expect(search("raincoat").tasks).toMatchObject([{ title: "Meghalaya trip", step: "Raincoat" }]);
  });

  it("keeps ticks across searches, so focus covers both", () => {
    const ui = createUiStore();

    ui.tick(search("office").tasks[0].id, true);
    ui.tick(search("meghalaya").tasks[0].id, true);
    ui.startFocus(ui.store.get().ticked);

    const focus = ui.store.get().focus!;
    expect(["Office work reports", "Meghalaya trip"].map((title) => focus.includes(app.task(title).id))).toEqual([true, true]);
  });

  it("lists nothing when nothing matches", () => {
    expect(listed("zzz")).toEqual([]);
  });
});
