import type { Task } from "@/modules/tasks/domain/task";
import type { Action } from "./actions";
import type { AppState, Routine } from "./app-state";

interface ListChange<T> {
  restore: { index: number; item: T }[]; // entries as they were, at the places they were
  added: string[];
}

// Enough to take back the last change, without keeping a copy of everything.
export interface UndoRecord {
  label: string;
  tasks: ListChange<Task>;
  routines: ListChange<Routine>;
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

// The wording of the undo bar; null for changes that cannot be taken back.
export function describe(before: AppState, after: AppState, action: Action): string | null {
  const task = "taskId" in action ? before.tasks.find((t) => t.id === action.taskId) : undefined;
  const step = "stepId" in action ? task?.steps.find((s) => s.id === action.stepId) : undefined;
  const renamed = (from: string | undefined, to: string) => (from === to.trim() ? null : `Renamed "${from}" to "${to.trim()}"`);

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
    case "step.move":
      return `Moved "${step?.title}"`;
    case "step.release":
      return `Removed "${step?.title}" from "${task?.title}"`;
    case "step.take": {
      const source = before.tasks.find((t) => t.id === action.sourceId);
      const moved = source?.steps.find((s) => s.id === action.sourceStepId) ?? source;
      return `Moved "${moved?.title}" to "${task?.title}"`;
    }
    case "task.make":
      return `Made the task "${action.title.trim()}"`;
    case "routine.checkNode":
    case "routine.checkStage":
      return "Changed a routine tick";
    default:
      return null;
  }
}

// Only the last change is kept: anything that alters tasks or routines replaces it, and clears it
// when there is no wording for it. `clears` does the same for a change that alters neither.
export function remember(before: AppState, after: AppState, label: string | null, clears = false): AppState {
  const tasks = compare(before.tasks, after.tasks);
  const routines = compare(before.routines, after.routines);
  const touched = [tasks, routines].some((c) => c.restore.length || c.added.length);
  if (!touched && !clears) return after;
  return { ...after, undo: label ? { label, tasks, routines } : null };
}

export function takeBack(state: AppState, record: UndoRecord): AppState {
  return { ...state, tasks: revert(state.tasks, record.tasks), routines: revert(state.routines, record.routines), undo: null };
}
