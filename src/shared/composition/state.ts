import { randomUUID } from "node:crypto";
import path from "node:path";
import { APP_DIR, STATE_FILE } from "@/shared/config/env";
import { createFsStateRepository } from "@/modules/state/fs-state-repository";
import { createStateService } from "@/modules/state/state-service";

// Composition root for app state: wires the file repository and real clock/id generator.
export const stateService = createStateService({
  repo: createFsStateRepository(STATE_FILE),
  now: () => new Date(),
  newId: () => randomUUID(),
});

// The Obsidian folder chosen in Settings; a relative path is taken from the app folder.
export async function vaultDir(): Promise<string> {
  const { settings } = await stateService.getState();
  return path.resolve(APP_DIR, settings.vaultPath);
}
