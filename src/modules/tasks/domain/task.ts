import type { Recurrence } from "@/modules/execution/recurrence/recurrence";

export type StepState = "locked" | "ready" | "waiting" | "done";

export interface Step {
  id: string;
  title: string;
  dependsOn: string[];
  state: StepState;
  details: string;
  links: string[];
  note?: string; // what it is waiting for
  waitingSince?: string; // ISO; kept after it is done, for the waiting report
  doneAt?: string;
}

export interface Task {
  id: string;
  title: string;
  category: string;
  section?: string;
  details: string;
  links: string[];
  steps: Step[];
  pickedOn: string | null; // null means it is in the backlog
  doneOn: string | null;
  clearedOn?: string; // the day a repeating task was last finished
  starred: boolean;
  waiting: { note: string; since: string } | null; // only for a task without steps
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
  const held = task.steps.length
    ? !task.steps.some((s) => s.state === "ready") && task.steps.some((s) => s.state === "waiting")
    : task.waiting !== null;
  return held ? "waiting" : "doing";
}
