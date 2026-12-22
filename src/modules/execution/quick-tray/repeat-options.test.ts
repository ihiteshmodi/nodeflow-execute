import { describe, expect, it } from "vitest";
import { nextDueOn } from "@/modules/execution/recurrence/recurrence";
import { repeatRule, type RepeatOption } from "./repeat-options";

const TODAY = "2026-12-22"; // Tuesday

describe("repeat options", () => {
  it.each<[RepeatOption, string | null]>([
    ["none", null],
    ["days", "2026-12-24"], // Thursdays and Saturdays
    ["weekly", "2026-12-24"], // the first chosen day only
    ["monthly", "2027-01-05"],
    ["every_other_day", TODAY],
    ["every_day", TODAY],
    ["weekdays", TODAY],
    ["weekends", "2026-12-26"],
  ])("%s first comes due on %s", (option, expected) => {
    const rule = repeatRule(option, { days: [4, 6], monthDay: 5 }, TODAY);

    expect(rule ? nextDueOn(rule, TODAY) : null).toBe(expected);
  });

  it("needs a day before a day-based rule can be saved", () => {
    expect(repeatRule("days", { days: [], monthDay: 1 }, TODAY)).toBeNull();
  });
});
