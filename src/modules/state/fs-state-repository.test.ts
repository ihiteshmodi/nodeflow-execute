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
      quickTasks: [{ id: "q1", title: "Pay bill", scheduledFor: null, checked: false, lastTouchedOn: "2026-12-22" }],
    };

    await repo.save(state);

    expect(await repo.load()).toEqual(state);
    expect(JSON.parse(await readFile(file, "utf-8"))).toEqual(state);
  });

  it("fails loudly when the file is not valid JSON", async () => {
    const file = path.join(dir, "state.json");
    await writeFile(file, "{not json", "utf-8");
    await expect(createFsStateRepository(file).load()).rejects.toThrow();
  });
});
