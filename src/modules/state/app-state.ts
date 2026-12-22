import type { Recurrence } from "@/modules/execution/recurrence/recurrence";
import type { Task } from "@/modules/tasks/domain/task";
import type { Step } from "@/modules/execution/step-graph/step-graph";
import type { QuickTask } from "@/modules/execution/quick-tasks/quick-tasks";
import type { FrogSlots } from "@/modules/execution/tracking/frog-slots";
import type { RoutineStage } from "@/modules/execution/tracking/routine-stages";

export interface Pipeline {
  id: string;
  title: string;
  nodes: Step[];
  upNext: boolean;
  icebox: boolean;
  scheduledFor: string | null;
  lastTouchedOn: string;
  delayCount: number;
  lastDeferredDate: string | null;
  totalDelays?: number; // days ever put off; survives completion
  longestStreak?: number;
}

export interface RoutineNode {
  id: string;
  title: string;
  dependsOn: string[];
  doneOn: string | null; // the day this step was last checked off
}

interface RoutineBase {
  id: string;
  title: string;
  cadence: Recurrence;
  createdOn?: string;
  history?: Record<string, number>; // day -> fraction completed, 0 to 1
}

export type Routine =
  | (RoutineBase & { kind: "chain"; nodes: RoutineNode[] })
  | (RoutineBase & { kind: "stages"; targetTotal: number; unit: string; stages: RoutineStage[] });

export interface Settings {
  resetHour: number; // routines roll over to the next day at this hour
  vaultPath: string; // folder for the Pomodoro log, relative to the app or absolute
  durations: { focus: number; break: number; quick: number }; // minutes
}

export interface AppState {
  tasks: Task[];
  pipelines: Pipeline[];
  routines: Routine[];
  quickTasks: QuickTask[];
  frogSlots: FrogSlots;
  settings: Settings;
}

export function emptyState(): AppState {
  return {
    tasks: [],
    pipelines: [],
    routines: [],
    quickTasks: [],
    frogSlots: { primaryId: null, secondaryIds: [] },
    settings: { resetHour: 0, vaultPath: "vault/Productivity", durations: { focus: 25, break: 5, quick: 2 } },
  };
}
