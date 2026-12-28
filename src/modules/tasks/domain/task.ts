import type { Recurrence } from "@/modules/execution/recurrence/recurrence";
import type { Comment } from "./comments";
import type { Group } from "./groups";

export type StepState = "locked" | "ready" | "waiting" | "blocked" | "done" | "wontdo";

// The status a person sets; "open" covers both next and locked.
export type ItemStatus = "open" | "waiting" | "blocked" | "done" | "wontdo";

// Nothing is left to do on it: it was done, or given up as not needed.
export const isClosed = (state: StepState | ItemStatus) => state === "done" || state === "wontdo";

export interface Step {
  id: string;
  title: string;
  dependsOn: string[];
  state: StepState;
  details: string;
  links: string[];
  category?: string; // kept from the loose step it was, when it differs from the task's
  subtaskId?: string; // the task this card stands for; its title and state follow that task
  minutes?: number; // how long it is expected to take
  strict?: boolean; // needs the earlier steps done; otherwise waiting or blocked ones hold nothing back
  note?: string; // what it is waiting for, or why it is blocked
  waitingSince?: string; // ISO; kept after it is done, for the waiting report
  doneAt?: string; // when it was closed, as done or as won't do
  comments?: Comment[];
}

export interface Tick {
  title: string;
  at: string; // ISO
}

export interface Task {
  id: string;
  title: string;
  isTask?: true; // the user called it a task, so it stays one with no steps of its own
  category: string;
  group?: Group; // set only when it differs from its category's
  section?: string;
  details: string;
  links: string[];
  comments?: Comment[]; // on the task itself, or on a loose step
  steps: Step[];
  pickedOn: string | null; // null means it is in the backlog
  doneOn: string | null; // the day it was closed
  wontDo?: true; // set only with doneOn: closed without any of it being done
  clearedOn?: string; // the day a repeating task was last finished
  lastTicks?: Tick[]; // tick times its steps cannot hold: repeating clears them, and it may have no steps
  starred: boolean;
  rank?: number; // its place among the boxes in progress
  minutes?: number; // for a loose step; inside a task each step has its own
  waiting: { note?: string; since: string } | null; // only for a loose step
  blocked?: { note?: string } | null; // only for a loose step
  createdOn: string;
  lastTouchedOn: string;
  scheduledFor: string | null;
  repeat: Recurrence | null;
  sources: string[]; // the note lines it came from, so a second import adds nothing
}

export type TaskStatus = "backlog" | "doing" | "waiting" | "done";

export function taskStatus(task: Task): TaskStatus {
  if (task.doneOn) return "done";
  if (!task.pickedOn) return "backlog";
  const held = !task.steps.some((s) => s.state === "ready") && task.steps.some((s) => s.state === "waiting");
  return held ? "waiting" : "doing";
}

// What a timer session on a step is filed under; a one-step task named after it would only repeat itself.
export const sessionGroup = (task: Task, stepTitle: string) => (stepTitle === task.title ? task.category : task.title);
