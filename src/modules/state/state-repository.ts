import type { AppState } from "./app-state";

export interface StateRepository {
  load(): Promise<AppState>;
  // Reads, changes and saves in one step. If `change` throws, nothing is saved.
  update(change: (state: AppState) => AppState): Promise<AppState>;
  close(): Promise<void>;
}
