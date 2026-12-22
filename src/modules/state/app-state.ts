import type { Recurrence } from "@/modules/execution/recurrence/recurrence";
import type { Task } from "@/modules/tasks/domain/task";
import type { RoutineStage } from "@/modules/execution/tracking/routine-stages";
import type { UndoRecord } from "./undo";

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
  optional?: boolean; // a reminder for spare time: skipping it is not a miss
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
  routines: Routine[];
  extraCategories: string[]; // categories that belong to Extra Time; the rest are Focus
  settings: Settings;
  undo: UndoRecord[]; // changes that can be taken back, newest last
  redo: UndoRecord[];
}

export function emptyState(): AppState {
  return {
    tasks: [],
    routines: [],
    extraCategories: [],
    undo: [],
    redo: [],
    settings: { resetHour: 0, vaultPath: "vault/Productivity", durations: { focus: 25, break: 5, quick: 2 } },
  };
}
