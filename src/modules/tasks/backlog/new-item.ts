import type { Action } from "@/modules/state/actions";
import type { AppState } from "@/modules/state/app-state";
import { isLoose } from "@/modules/tasks/domain/loose-step";
import { isCard, isProject } from "@/modules/tasks/domain/nesting";
import type { StepRef } from "@/modules/tasks/domain/task-actions";
import { isClosed } from "@/modules/tasks/domain/task";
import { addDays } from "@/shared/calendar/calendar-day";
import { repeatRule, type RepeatOption } from "./repeat-options";

export type When = "today" | "tomorrow" | "pick" | null;

// A step of the new task: a typed one, or one that already exists and will move into it.
export interface DraftStep {
  title: string;
  ref?: StepRef;
  from?: string | null; // the task it is in now
}

export type ItemKind = "task" | "step";

export interface NewItemDraft {
  kind?: ItemKind | null; // null until the person picks one
  title: string;
  details?: string;
  category: string;
  steps: DraftStep[]; // only for a task
  when: When;
  date: string; // used when `when` is "pick"
  repeat: RepeatOption;
  days: number[];
  monthDay: number;
}

const SUGGESTIONS_SHOWN = 8;
const keyOf = ({ taskId, stepId }: StepRef) => `${taskId}:${stepId}`;

// Unfinished steps whose name has what was typed: the exact name first, then those in no task.
export function existingSteps(state: AppState, search: string, chosen: DraftStep[]) {
  const wanted = search.trim().toLowerCase();
  if (!wanted) return [];
  const taken = new Set(chosen.flatMap((s) => (s.ref ? [keyOf(s.ref)] : [])));
  const exact = (title: string) => Number(title.toLowerCase() === wanted);

  return state.tasks
    .filter((t) => !t.doneOn)
    .flatMap((t) =>
      isLoose(t)
        ? [{ title: t.title, ref: { taskId: t.id, stepId: null as string | null }, from: null as string | null }]
        : t.steps
            .filter((s) => !isClosed(s.state) && !isCard(s))
            .map((s) => ({ title: s.title, ref: { taskId: t.id, stepId: s.id as string | null }, from: isProject(t) ? t.title : null })),
    )
    .filter((c) => c.title.toLowerCase().includes(wanted) && !taken.has(keyOf(c.ref)))
    .sort((a, b) => exact(b.title) - exact(a.title) || Number(a.from !== null) - Number(b.from !== null))
    .slice(0, SUGGESTIONS_SHOWN);
}

// What Enter adds: the existing step of exactly that name if there is one, else a new one.
export function stepFor(state: AppState, typed: string, chosen: DraftStep[]): DraftStep | null {
  const title = typed.trim();
  if (!title) return null;
  const found = existingSteps(state, title, chosen).find((s) => s.title.toLowerCase() === title.toLowerCase());
  return found ?? { title };
}

export const needsDays = ({ repeat, days }: Pick<NewItemDraft, "repeat" | "days">) => (repeat === "days" || repeat === "weekly") && days.length === 0;

export const dateFor = (when: When, date: string, today: string) =>
  when === "today" ? today : when === "tomorrow" ? addDays(today, 1) : when === "pick" ? date || null : null;

// A typed name is enough once the person has said what it is.
export const canAdd = (draft: NewItemDraft) => Boolean(draft.title.trim() && draft.kind) && !needsDays(draft);

export function newItem(draft: NewItemDraft, today: string): Action {
  const { kind, title, details, category, days, monthDay } = draft;
  return {
    type: "task.add",
    ...(kind && { kind }),
    title,
    ...(details && { details }),
    category,
    steps: kind === "step" ? [] : draft.steps.map((step) => step.ref ?? step.title),
    scheduledFor: dateFor(draft.when, draft.date, today),
    repeat: repeatRule(draft.repeat, { days, monthDay }, today),
  };
}
