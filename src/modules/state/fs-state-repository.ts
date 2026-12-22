import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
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
      return JSON.parse(raw) as AppState;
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
