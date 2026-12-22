import { describe, expect, it } from "vitest";
import { createUiStore } from "@/shared/client/ui-store";
import { memory } from "../memory";

function pressed(direction: 1 | -1, times: number, saved = memory()) {
  const ui = createUiStore(saved);
  for (let i = 0; i < times; i++) ui.resize(direction);
  return ui;
}

describe("Board size", () => {
  it("grows and shrinks in steps of 10 from 100%", () => {
    const ui = createUiStore();
    expect(ui.store.get().zoom).toBe(100);

    ui.resize(1);
    expect(ui.store.get().zoom).toBe(110);

    ui.resize(-1);
    ui.resize(-1);
    expect(ui.store.get().zoom).toBe(90);
  });

  it.each([
    ["bigger", 1 as const, 150],
    ["smaller", -1 as const, 70],
  ])("stops getting %s at its limit", (_, direction, limit) => {
    expect(pressed(direction, 10).store.get().zoom).toBe(limit);
  });

  it("is remembered when the app is opened again", () => {
    const saved = memory();
    pressed(1, 2, saved);

    const reopened = createUiStore(saved);
    reopened.restore();

    expect(reopened.store.get().zoom).toBe(120);
  });
});
