import { describe, expect, it } from "vitest";
import { presentBacklog } from "@/modules/tasks/backlog/backlog-presenter";
import { pickable } from "@/modules/tasks/dashboard/dashboard-presenter";
import type { Group } from "@/modules/tasks/domain/groups";
import { createUiStore } from "@/shared/client/ui-store";
import { world } from "../world";

const TODAY = "2026-12-22";

function app() {
  const w = world();
  w.given("Pay rent", { category: "Admin" });
  w.given("Explore Blender tools", { category: "Vault" });
  const listed = (group: Group) =>
    presentBacklog(w.state, TODAY, { group })
      .groups.flatMap((g) => g.rows.map((r) => r.title))
      .sort();
  const moveCategory = (category: string, group: Group) => w.act({ type: "category.setGroup", category, group });
  const move = (title: string, group: Group) => w.act({ type: "tasks.setGroup", taskIds: [w.task(title).id], group });
  return { ...w, world: w, listed, moveCategory, move };
}

describe("Focus and Extra Time", () => {
  it("starts with everything in Focus", () => {
    const { listed } = app();

    expect([listed("focus"), listed("extra")]).toEqual([["Explore Blender tools", "Pay rent"], []]);
  });

  it("moves a whole category, including what is added to it later", () => {
    const { listed, moveCategory, world: w } = app();

    moveCategory("Vault", "extra");
    w.act({ type: "task.add", title: "Try firstmate", category: "Vault" });

    expect(listed("focus")).toEqual(["Pay rent"]);
    expect(listed("extra")).toEqual(["Explore Blender tools", "Try firstmate"]);
  });

  it("lets one item differ from its category", () => {
    const { listed, moveCategory, move } = app();

    moveCategory("Vault", "extra");
    move("Explore Blender tools", "focus");

    expect(listed("focus")).toEqual(["Explore Blender tools", "Pay rent"]);
  });

  it("lists the steps of a task with their task", () => {
    const { listed, move, world: w } = app();
    w.act({ type: "task.make", title: "Gate", sourceIds: [w.task("Pay rent").id] });

    move("Gate", "extra");

    expect(listed("extra")).toEqual(["Pay rent"]);
  });

  it("offers one group at a time when picking up", () => {
    const { moveCategory, world: w } = app();

    moveCategory("Vault", "extra");

    expect(pickable(w.state, "", "extra").map((t) => t.title)).toEqual(["Explore Blender tools"]);
  });

  it.each(["item", "category"])("takes a moved %s back with undo", (what) => {
    const { listed, move, moveCategory, world: w } = app();
    if (what === "item") move("Pay rent", "extra");
    else moveCategory("Admin", "extra");

    w.act({ type: "undo" });

    expect(listed("extra")).toEqual([]);
  });

  it("keeps the group of a renamed category, and gives it back with undo", () => {
    const { listed, moveCategory, world: w } = app();
    moveCategory("Vault", "extra");

    w.act({ type: "tasks.renameCategory", from: "Vault", to: "Ideas" });
    expect(listed("extra")).toEqual(["Explore Blender tools"]);

    w.act({ type: "undo" });
    expect(listed("extra")).toEqual(["Explore Blender tools"]);
  });

  it("remembers the view used last", () => {
    let saved: string | null = null;
    const memory = { load: () => saved, save: (view: string) => void (saved = view) };
    createUiStore(memory).showGroup("extra");

    const reopened = createUiStore(memory);
    reopened.restore();

    expect(reopened.store.get().group).toBe("extra");
  });
});
