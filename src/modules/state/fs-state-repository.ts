import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { upgradeTasks } from "@/modules/tasks/domain/loose-step";
import { emptyState, type AppState } from "./app-state";

export interface StateRepository {
  load(): Promise<AppState>;
  save(state: AppState): Promise<void>;
}

export function createFsStateRepository(file: string): StateRepository {
  return {
    async load() {
      let raw: string;
      try {
        raw = await readFile(file, "utf-8");
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return emptyState();
        throw error;
      }
      const saved = JSON.parse(raw) as Partial<AppState>;
      // Files written by earlier versions lack newer fields.
      const empty = emptyState();
      return {
        ...empty,
        ...saved,
        tasks: upgradeTasks(saved.tasks ?? []),
        settings: {
          ...empty.settings,
          ...saved.settings,
          durations: { ...empty.settings.durations, ...saved.settings?.durations },
        },
      };
    },
    async save(state) {
      await mkdir(path.dirname(file), { recursive: true });
      // Write to a temp file, then rename, so a crash never leaves a half-written state file.
      const tmp = `${file}.tmp`;
      await writeFile(tmp, JSON.stringify(state, null, 2), "utf-8");
      await rename(tmp, file);
    },
  };
}
