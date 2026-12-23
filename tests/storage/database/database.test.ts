import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { emptyState, type AppState } from "@/modules/state/app-state";
import { createLmdbStateRepository } from "@/modules/state/lmdb-state-repository";
import { recordChanges } from "@/modules/state/state-records";
import type { StateRepository } from "@/modules/state/state-repository";
import { world } from "../../tasks/world";

let dir: string;
let oldFile: string;
let opened: StateRepository[];

beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "nodeflow-db-"));
  oldFile = path.join(dir, "state.json");
  opened = [];
});

afterEach(async () => {
  for (const repo of opened) await repo.close();
  await rm(dir, { recursive: true, force: true });
});

function database() {
  const repo = createLmdbStateRepository(path.join(dir, "db"), oldFile);
  opened.push(repo);
  return repo;
}

function savedData(): AppState {
  const app = world();
  app.given("Gate latch", { steps: ["Measure gate", "Buy latch"], ordered: true, picked: true });
  app.given("Fix fence");
  app.given("Paint shed");
  app.act({ type: "routine.create", kind: "chain", title: "Skin", cadence: { kind: "every_day" }, steps: [{ title: "Serum", dependsOn: [] }] });
  app.act({ type: "settings.update", settings: { ...app.state.settings, resetHour: 4 } });
  return JSON.parse(JSON.stringify(app.state)) as AppState;
}

const rename = (title: string) => (state: AppState) => ({
  ...state,
  tasks: state.tasks.map((t) => (t.title === "Fix fence" ? { ...t, title } : t)),
});

describe("a lock saved by an earlier version", () => {
  it.each([
    [undefined, "ready"],
    [true, "locked"],
  ])("is read with needs-earlier %s as %s", async (strict, expected) => {
    const repo = database();
    const saved = savedData();
    saved.tasks[0].steps[1] = { ...saved.tasks[0].steps[1], strict: strict as true | undefined, state: "locked" };
    await repo.update(() => saved);
    await repo.close();

    const { tasks } = await database().load();

    expect(tasks[0].steps[1].state).toBe(expected);
  });
});

describe("built-in database", () => {
  it("starts empty when there is no old file", async () => {
    expect(await database().load()).toEqual(emptyState());
  });

  it("moves the current data over, in the same order, and leaves the old file alone", async () => {
    const data = savedData();
    const text = JSON.stringify(data, null, 2);
    await writeFile(oldFile, text, "utf-8");

    expect(await database().load()).toEqual(data);
    expect(await readFile(oldFile, "utf-8")).toBe(text);
  });

  it("does not read the old file again after the move", async () => {
    await writeFile(oldFile, JSON.stringify(savedData()), "utf-8");
    const first = database();
    await first.update(rename("Fix the back fence"));
    await first.close();
    opened = [];

    const loaded = await database().load();

    expect(loaded.tasks.map((t) => t.title)).toEqual(["Gate latch", "Fix the back fence", "Paint shed"]);
  });

  it("fills in settings for an old file saved before they existed", async () => {
    await writeFile(oldFile, JSON.stringify({ routines: [] }), "utf-8");

    expect((await database().load()).settings).toEqual(emptyState().settings);
  });

  it("stops and writes nothing when the old file is damaged", async () => {
    await writeFile(oldFile, "{not json", "utf-8");
    await expect(database().load()).rejects.toThrow();

    await writeFile(oldFile, JSON.stringify(savedData()), "utf-8");

    expect((await database().load()).tasks).toHaveLength(3);
  });

  it("removes what was deleted and keeps the new order after a restart", async () => {
    await writeFile(oldFile, JSON.stringify(savedData()), "utf-8");
    const first = database();
    await first.update((state) => ({ ...state, tasks: [state.tasks[2], state.tasks[0]], routines: [] }));
    await first.close();
    opened = [];

    const loaded = await database().load();

    expect(loaded.tasks.map((t) => t.title)).toEqual(["Paint shed", "Gate latch"]);
    expect(loaded.routines).toEqual([]);
  });

  it("turns the single remembered change of an earlier version into a list", async () => {
    const record = { label: "Old change", tasks: { restore: [], added: [] }, routines: { restore: [], added: [] } };
    await writeFile(oldFile, JSON.stringify({ ...savedData(), undo: record, redo: undefined }), "utf-8");

    const loaded = await database().load();

    expect([loaded.undo, loaded.redo]).toEqual([[record], []]);
  });

  it("writes only the records that changed", () => {
    const app = world();
    app.given("Gate latch", { steps: ["Measure gate"], picked: true });
    app.given("Fix fence");
    app.given("Paint shed");
    const before = app.state;
    app.finishStep("Gate latch", "Measure gate");

    const { put, remove } = recordChanges(before, app.state);

    expect(put.map(([key]) => key)).toEqual([["task", app.task("Gate latch").id], "undo"]);
    expect(remove).toEqual([]);
  });

  it("loses no change when another program writes at the same time", async () => {
    await writeFile(oldFile, JSON.stringify(savedData()), "utf-8");
    const app = database();
    const importer = database();
    await app.load();

    await importer.update((state) => ({ ...state, tasks: [...state.tasks, { ...state.tasks[1], id: "new", title: "Imported" }] }));
    await app.update(rename("Fix the back fence"));

    const titles = (await importer.load()).tasks.map((t) => t.title);
    expect(titles).toEqual(["Gate latch", "Fix the back fence", "Paint shed", "Imported"]);
  });
});
