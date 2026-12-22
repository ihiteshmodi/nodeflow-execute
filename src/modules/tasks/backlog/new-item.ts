import type { Action } from "@/modules/state/actions";
import { addDays } from "@/shared/calendar/calendar-day";
import { repeatRule, type RepeatOption } from "./repeat-options";

export type When = "today" | "tomorrow" | "pick" | null;

export interface NewItemDraft {
  title: string;
  category: string;
  steps: string; // one per line; any makes it a task
  when: When;
  date: string; // used when `when` is "pick"
  repeat: RepeatOption;
  days: number[];
  monthDay: number;
}

export const needsDays = ({ repeat, days }: Pick<NewItemDraft, "repeat" | "days">) => (repeat === "days" || repeat === "weekly") && days.length === 0;

export const dateFor = (when: When, date: string, today: string) =>
  when === "today" ? today : when === "tomorrow" ? addDays(today, 1) : when === "pick" ? date || null : null;

export function newItem(draft: NewItemDraft, today: string): Action {
  const { title, category, days, monthDay } = draft;
  return {
    type: "task.add",
    title,
    category,
    steps: draft.steps.split("\n"),
    scheduledFor: dateFor(draft.when, draft.date, today),
    repeat: repeatRule(draft.repeat, { days, monthDay }, today),
  };
}
