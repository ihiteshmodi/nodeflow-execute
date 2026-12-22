import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { emptyState, type AppState } from "./app-state";
import { createFsStateRepository } from "./fs-state-repository";

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "nodeflow-state-"));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe("fs state repository", () => {
  it("returns an empty state when the file does not exist yet", async () => {
    const repo = createFsStateRepository(path.join(dir, "state.json"));
    expect(await repo.load()).toEqual(emptyState());
  });

  it("saves and loads the same state", async () => {
    const file = path.join(dir, "data", "state.json");
    const repo = createFsStateRepository(file);
    const state: AppState = {
      ...emptyState(),
      tasks: [
        {
          id: "t1",
          title: "Pay bill",
          category: "Admin",
          details: "",
          links: [],
          steps: [],
          pickedOn: null,
          doneOn: null,
          starred: false,
          waiting: null,
          createdOn: "2026-12-22",
          lastTouchedOn: "2026-12-22",
          scheduledFor: null,
          repeat: null,
          sources: [],
        },
      ],
    };

    await repo.save(state);

    expect(await repo.load()).toEqual(state);
    expect(JSON.parse(await readFile(file, "utf-8"))).toEqual(state);
  });

  it("fills in settings for a state file saved before they existed", async () => {
    const file = path.join(dir, "state.json");
    await writeFile(file, JSON.stringify({ pipelines: [], routines: [], quickTasks: [], frogSlots: { primaryId: null, secondaryIds: [] } }), "utf-8");

    const loaded = await createFsStateRepository(file).load();

    expect(loaded.settings).toEqual({
      resetHour: 0,
      vaultPath: "vault/Productivity",
      durations: { focus: 25, break: 5, quick: 2 },
    });
  });

  it("fails loudly when the file is not valid JSON", async () => {
    const file = path.join(dir, "state.json");
    await writeFile(file, "{not json", "utf-8");
    await expect(createFsStateRepository(file).load()).rejects.toThrow();
  });
});
