import { readFileSync } from "node:fs";
import { upgradeTasks } from "@/modules/tasks/domain/loose-step";
import { emptyState, type AppState } from "./app-state";
import { asHistory } from "./undo";

// The JSON file the app used before it had a database. Null when there is none.
export function readStateFile(file: string): AppState | null {
  let raw: string;
  try {
    raw = readFileSync(file, "utf-8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
  const saved = JSON.parse(raw) as Partial<AppState>;
  // Files written by earlier versions lack newer fields.
  const empty = emptyState();
  return {
    tasks: upgradeTasks(saved.tasks ?? []),
    routines: saved.routines ?? [],
    extraCategories: saved.extraCategories ?? [],
    undo: asHistory(saved.undo),
    redo: asHistory(saved.redo),
    settings: {
      ...empty.settings,
      ...saved.settings,
      durations: { ...empty.settings.durations, ...saved.settings?.durations },
    },
  };
}
