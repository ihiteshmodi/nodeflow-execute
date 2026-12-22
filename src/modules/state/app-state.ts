import type { Recurrence } from "@/modules/execution/recurrence/recurrence";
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
}

export interface RoutineNode {
  id: string;
  title: string;
  dependsOn: string[];
  doneOn: string | null; // the day this step was last checked off
}

export type Routine =
  | { id: string; title: string; kind: "chain"; cadence: Recurrence; nodes: RoutineNode[] }
  | {
      id: string;
      title: string;
      kind: "stages";
      cadence: Recurrence;
      targetTotal: number;
      unit: string;
      stages: RoutineStage[];
    };

export interface Settings {
  resetHour: number; // routines roll over to the next day at this hour
  vaultPath: string; // folder for the Pomodoro log, relative to the app or absolute
  durations: { focus: number; break: number; quick: number }; // minutes
}

export interface AppState {
  pipelines: Pipeline[];
  routines: Routine[];
  quickTasks: QuickTask[];
  frogSlots: FrogSlots;
  settings: Settings;
}

export function emptyState(): AppState {
  return {
    pipelines: [],
    routines: [],
    quickTasks: [],
    frogSlots: { primaryId: null, secondaryIds: [] },
    settings: { resetHour: 0, vaultPath: "vault/Productivity", durations: { focus: 25, break: 5, quick: 2 } },
  };
}
