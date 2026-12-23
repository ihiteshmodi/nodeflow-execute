import { describe, expect, it } from "vitest";
import { createUiStore } from "@/shared/client/ui-store";
import { memory } from "../memory";
import { world } from "../world";

const FIRST = "Write the report";
const NEXT = "Send the report";

function release(strict?: boolean) {
  const app = world();
  app.given("Release", { steps: [FIRST], picked: true });
  const taskId = app.task("Release").id;
  app.act({ type: "step.add", taskId, title: NEXT, after: [app.step("Release", FIRST).id], before: [], strict });
  return app;
}

const next = (app: ReturnType<typeof world>) => app.step("Release", NEXT).state;

describe("needs earlier steps done", () => {
  it.each([undefined, false])("never locks a step added with the box %s", (strict) => {
    expect(next(release(strict))).toBe("ready");
  });

  it("locks a step added with the box ticked until the earlier one is done", () => {
    const app = release(true);
    expect(next(app)).toBe("locked");

    app.finishStep("Release", FIRST);

    expect(next(app)).toBe("ready");
  });

  it("locks and opens a step with the switch in its window", () => {
    const app = release();
    const ids = { taskId: app.task("Release").id, stepId: app.step("Release", NEXT).id };

    app.act({ type: "step.setStrict", ...ids, strict: true });
    expect(next(app)).toBe("locked");

    app.act({ type: "step.setStrict", ...ids, strict: false });
    expect(next(app)).toBe("ready");
  });

  it("leaves the box as it was last set, also after opening the app again", () => {
    const saved = memory();
    const reopened = () => {
      const ui = createUiStore(saved);
      ui.restore();
      return ui;
    };
    expect(reopened().store.get().needsEarlier).toBe(false);

    reopened().setNeedsEarlier(true);
    expect(reopened().store.get().needsEarlier).toBe(true);

    reopened().setNeedsEarlier(false);
    expect(reopened().store.get().needsEarlier).toBe(false);
  });
});
