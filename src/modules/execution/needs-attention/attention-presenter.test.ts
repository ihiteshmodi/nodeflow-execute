import { describe, expect, it } from "vitest";
import { buildState, newPipeline } from "@/modules/state/test-support";
import { presentAttention } from "./attention-presenter";

const TODAY = "2026-12-22";

const delayed = (title: string, delayCount: number) => ({ title, delayCount });

function state(...pipelines: { title: string; delayCount: number }[]) {
  const built = buildState(pipelines.map((p) => newPipeline(p.title, "Step")));
  return {
    ...built,
    pipelines: built.pipelines.map((p, i) => ({ ...p, delayCount: pipelines[i].delayCount, lastDeferredDate: TODAY })),
  };
}

describe("needs attention", () => {
  it("lists delayed pipelines, worst first, escalating at 3 and 5 days", () => {
    const items = presentAttention(state(delayed("A", 1), delayed("B", 0), delayed("C", 5), delayed("D", 3)), TODAY, new Set());

    expect(items.map((i) => [i.title, i.level, i.callout])).toEqual([
      ["C", "red", true],
      ["D", "amber", true],
      ["A", "normal", false],
    ]);
    expect(items[2]).toMatchObject({
      badge: "Delayed 1 day straight",
      detail: `Last deferred: ${TODAY} · 1 consecutive delay`,
      kickOff: { label: "Step" },
    });
  });

  it("hides a dismissed callout until the pipeline is delayed again", () => {
    const [first] = presentAttention(state(delayed("A", 3)), TODAY, new Set());
    const dismissed = new Set([first.calloutKey]);

    expect(presentAttention(state(delayed("A", 3)), TODAY, dismissed)[0].callout).toBe(false);
    expect(presentAttention(state(delayed("A", 4)), TODAY, dismissed)[0].callout).toBe(true);
  });
});
