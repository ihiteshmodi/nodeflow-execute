import { describe, expect, it } from "vitest";
import { allCategories, categoryOptions, firstChoice } from "@/modules/tasks/category-options";
import { world } from "../world";

const ALL = ["Admin", "Home Maintenance", "Trips"];

describe("pick a category", () => {
  it.each<[string, string[], string | null]>([
    ["", ALL, null],
    ["ma", ["Home Maintenance"], "ma"],
    ["admin", ["Admin"], null],
    ["  Garden ", [], "Garden"],
  ])("for %j lists %j and offers to add %j", (typed, matches, add) => {
    expect(categoryOptions(ALL, typed)).toEqual({ matches, add });
  });

  it.each<[string, string | null]>([
    ["trips", "Trips"],
    ["ma", "Home Maintenance"],
    ["Garden", "Garden"],
    ["  ", null],
  ])("takes %j with Enter as %j", (typed, chosen) => {
    expect(firstChoice(ALL, typed)).toBe(chosen);
  });

  it("counts a category that only a step still has", () => {
    const app = world();
    app.given("Errands", { category: "Admin" });
    app.given("Trip", { category: "Trips", steps: ["Pack"] });
    app.act({ type: "step.take", taskId: app.task("Trip").id, sourceId: app.task("Errands").id, sourceStepId: null, after: [], before: [] });

    expect(allCategories(app.state.tasks)).toEqual(["Admin", "Trips"]);
  });

  it("puts the exact name ahead of longer ones that contain it", () => {
    expect(firstChoice(["Home Trips", "Trips"], "trips")).toBe("Trips");
  });
});
