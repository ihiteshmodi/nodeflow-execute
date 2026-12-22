import { randomUUID } from "node:crypto";
import { STATE_FILE } from "@/shared/config/env";
import { createFsStateRepository } from "@/modules/state/fs-state-repository";
import { createStateService } from "@/modules/state/state-service";

// Composition root for app state: wires the file repository and real clock/id generator.
export const stateService = createStateService({
  repo: createFsStateRepository(STATE_FILE),
  now: () => new Date(),
  newId: () => randomUUID(),
});
