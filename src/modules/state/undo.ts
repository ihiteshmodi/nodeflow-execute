import { formatMinutes } from "@/modules/tasks/domain/minutes";
import type { Task } from "@/modules/tasks/domain/task";
import { STATUS_LABELS } from "@/modules/tasks/status-labels";
import type { Action } from "./actions";
import type { AppState, Routine } from "./app-state";

export const HISTORY_LIMIT = 50;

interface ListChange<T> {
  restore: { index: number; item: T }[]; // entries as they were, at the places they were
  added: string[];
}

// Enough to take back one change, without keeping a copy of everything.
export interface UndoRecord {
  label: string;
  tasks: ListChange<Task>;
  routines: ListChange<Routine>;
  extraCategories?: string[]; // as they were, when the change touched them
}

function compare<T extends { id: string }>(before: T[], after: T[]): ListChange<T> {
  const now = new Map(after.map((item) => [item.id, item]));
  const was = new Set(before.map((item) => item.id));
  return {
    restore: before.flatMap((item, index) => (now.get(item.id) === item ? [] : [{ index, item }])),
    added: after.filter((item) => !was.has(item.id)).map((item) => item.id),
  };
}

function revert<T extends { id: string }>(current: T[], change: ListChange<T>): T[] {
  const replaced = new Set([...change.added, ...change.restore.map((r) => r.item.id)]);
  const list = current.filter((item) => !replaced.has(item.id));
  for (const { index, item } of change.restore) list.splice(index, 0, item);
  return list;
}

// What it would take to get back to `before`; null when the change touched nothing that can be undone.
function record(before: AppState, after: AppState, label: string): UndoRecord | null {
  const tasks = compare(before.tasks, after.tasks);
  const routines = compare(before.routines, after.routines);
  const moved = before.extraCategories !== after.extraCategories;
  const touched = moved || [tasks, routines].some((c) => c.restore.length || c.added.length);
  return touched ? { label, tasks, routines, ...(moved && { extraCategories: before.extraCategories }) } : null;
}

const revertTo = (state: AppState, change: UndoRecord): AppState => ({
  ...state,
  tasks: revert(state.tasks, change.tasks),
  routines: revert(state.routines, change.routines),
  extraCategories: change.extraCategories ?? state.extraCategories,
});

// The wording shown on the Undo and Redo buttons.
export function describe(before: AppState, after: AppState, action: Action): string {
  const task = "taskId" in action ? before.tasks.find((t) => t.id === action.taskId) : undefined;
  const step = "stepId" in action ? task?.steps.find((s) => s.id === action.stepId) : undefined;
  const routine = "routineId" in action ? before.routines.find((r) => r.id === action.routineId) : undefined;
  const renamed = (from: string | undefined, to: string) => (from === to.trim() ? null : `Renamed "${from}" to "${to.trim()}"`);
  const groupName = (group: string | null) => (group === "extra" ? "Extra Time" : group === "focus" ? "Focus" : "its category's group");

  switch (action.type) {
    case "task.add": {
      const added = after.tasks.find((t) => !before.tasks.some((b) => b.id === t.id));
      return `Added "${added?.title}"`;
    }
    case "task.update": {
      const category = action.category.trim() || "Uncategorized";
      const moved = task?.category === category ? null : `Moved "${task?.title}" to the category "${category}"`;
      return renamed(task?.title, action.title) ?? moved ?? `Edited "${task?.title}"`;
    }
    case "task.addComment":
      return `Commented on "${step?.title ?? task?.title}"`;
    case "task.editComment":
      return `Edited a comment on "${task?.title}"`;
    case "task.deleteComment":
      return `Deleted a comment on "${task?.title}"`;
    case "task.fromStep":
      return `Made "${task?.title}" a task`;
    case "task.pickUp":
      return `Picked up "${task?.title}"`;
    case "task.star":
      return `${action.starred ? "Starred" : "Unstarred"} "${task?.title}"`;
    case "task.swap":
      return `Swapped the boxes "${task?.title}" and "${before.tasks.find((t) => t.id === action.withId)?.title}"`;
    case "step.add":
      return `Added "${action.title.trim()}" to "${task?.title}"`;
    case "step.update":
      return renamed(step?.title, action.title) ?? `Edited "${step?.title}"`;
    case "step.finish":
      return `Marked "${step?.title}" done`;
    case "task.finish":
      return `Marked "${task?.title}" done`;
    case "step.wait":
      return `"${step?.title}" is waiting`;
    case "step.resume":
      return `Resumed "${step?.title}"`;
    case "tasks.setStatus": {
      const name = step?.title ?? task?.title;
      return `Set "${name}" to ${STATUS_LABELS[action.status]}`;
    }
    case "task.schedule":
      return `Changed the date of "${task?.title}"`;
    case "step.setStrict":
      return `${action.strict ? "Made" : "Stopped"} "${step?.title}" ${action.strict ? "need" : "needing"} earlier steps`;
    case "step.reopen":
      return `Reopened "${step?.title}"`;
    case "task.reopen":
      return `Reopened "${task?.title}"`;
    case "task.putBack":
      return `Put back "${task?.title}"`;
    case "task.delete":
      return `Deleted "${task?.title}"`;
    case "step.delete":
      return `Deleted "${step?.title}"`;
    case "step.swap":
      return `Swapped "${step?.title}" and "${task?.steps.find((s) => s.id === action.withId)?.title}"`;
    case "step.move":
      return `Moved "${step?.title}" in "${task?.title}"`;
    case "step.connect":
    case "step.disconnect":
      return `Changed the order in "${task?.title}"`;
    case "step.release":
      return `Removed "${step?.title}" from "${task?.title}"`;
    case "step.take": {
      const source = before.tasks.find((t) => t.id === action.sourceId);
      const moved = source?.steps.find((s) => s.id === action.sourceStepId) ?? source;
      return `Moved "${moved?.title}" to "${task?.title}"`;
    }
    case "task.make":
      return `Made the task "${action.title.trim()}"`;
    case "tasks.import":
      return "Imported notes";
    case "tasks.renameCategory":
      return renamed(action.from, action.to) ?? `Renamed "${action.from}"`;
    case "tasks.setGroup": {
      const first = before.tasks.find((t) => t.id === action.taskIds[0]);
      const what = action.taskIds.length === 1 ? `"${first?.title}"` : `${action.taskIds.length} items`;
      return `Moved ${what} to ${groupName(action.group)}`;
    }
    case "tasks.setMinutes": {
      const what = action.items.length === 1 ? "1 step" : `${action.items.length} steps`;
      return action.minutes === null ? `Cleared the time on ${what}` : `Set ${formatMinutes(action.minutes)} on ${what}`;
    }
    case "category.setGroup":
      return `Moved the category "${action.category}" to ${groupName(action.group)}`;
    case "routine.create":
      return `Added the routine "${action.title.trim()}"`;
    case "routine.update":
      return renamed(routine?.title, action.title) ?? `Edited the routine "${routine?.title}"`;
    case "routine.delete":
      return `Deleted the routine "${routine?.title}"`;
    case "routine.swap":
      return `Swapped the routines "${routine?.title}" and "${before.routines.find((r) => r.id === action.withId)?.title}"`;
    case "routine.setCadence":
      return `Changed the schedule of "${routine?.title}"`;
    case "routine.checkNode":
    case "routine.checkStage":
      return `Changed a tick in "${routine?.title}"`;
    default:
      return "Last change";
  }
}

const push = (history: UndoRecord[], entry: UndoRecord) => [...history, entry].slice(-HISTORY_LIMIT);
const cleared = (history: UndoRecord[]) => (history.length ? [] : history);

// Records a new change; whatever had been undone can no longer be redone.
export function remember(before: AppState, after: AppState, label: string): AppState {
  const entry = record(before, after, label);
  return entry ? { ...after, undo: push(after.undo, entry), redo: cleared(after.redo) } : after;
}

export function takeBack(state: AppState): AppState {
  const last = state.undo.at(-1)!;
  const earlier = revertTo(state, last);
  const again = record(state, earlier, last.label);
  return { ...earlier, undo: state.undo.slice(0, -1), redo: again ? push(state.redo, again) : state.redo };
}

export function bringBack(state: AppState): AppState {
  const next = state.redo.at(-1)!;
  const later = revertTo(state, next);
  const again = record(state, later, next.label);
  return { ...later, redo: state.redo.slice(0, -1), undo: again ? push(state.undo, again) : state.undo };
}

// Data saved by earlier versions holds one record, or none.
export const asHistory = (saved: unknown): UndoRecord[] => (Array.isArray(saved) ? saved : saved ? [saved as UndoRecord] : []);
