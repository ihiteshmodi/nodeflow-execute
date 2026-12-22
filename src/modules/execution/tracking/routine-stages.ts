export interface RoutineStage {
  id: string;
  label: string;
  value: number;
  checkedOn: string | null; // the day this stage was last checked off
}

export interface RoutineStages {
  id: string;
  targetTotal: number;
  unit: string;
  stages: RoutineStage[];
}

// A stage counts only if it was checked on `today`, so yesterday's checks reset at midnight.
export function stageProgress(routine: RoutineStages, today: string) {
  const total = routine.stages
    .filter((s) => s.checkedOn === today)
    .reduce((sum, s) => sum + s.value, 0);
  return { total, target: routine.targetTotal, fraction: total / routine.targetTotal };
}
