import { describe, expect, it } from "vitest";
import { layoutSteps, NODE } from "./step-layout";

const step = (id: string, ...dependsOn: string[]) => ({ id, title: id, dependsOn, state: "locked" as const });

describe("step layout", () => {
  it("puts parallel branches in the same column on separate rows", () => {
    const layout = layoutSteps([step("ui"), step("test", "ui"), step("deploy", "ui")]);
    const second = NODE.width + NODE.gapX;

    expect(layout.positions).toEqual({
      ui: { x: 0, y: 0 },
      test: { x: second, y: 0 },
      deploy: { x: second, y: NODE.height + NODE.gapY },
    });
    expect(layout.edges.map((e) => [e.from, e.to])).toEqual([
      ["ui", "test"],
      ["ui", "deploy"],
    ]);
    expect(layout.width).toBe(second + NODE.width);
  });
});
