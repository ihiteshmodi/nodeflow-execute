import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { emptyState } from "./app-state";
import { createLmdbStateRepository } from "./lmdb-state-repository";
import type { StateRepository } from "./state-repository";
import { createStateService } from "./state-service";

let dir: string;
let repo: StateRepository;

beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "nodeflow-service-"));
  repo = createLmdbStateRepository(path.join(dir, "db"), path.join(dir, "state.json"));
});

afterEach(async () => {
  await repo.close();
  await rm(dir, { recursive: true, force: true });
});

function makeService(now = () => new Date("2026-12-22T09:00:00")) {
  let n = 0;
  return createStateService({ repo, now, newId: () => `id-${++n}` });
}

describe("state service", () => {
  it("applies concurrent actions one after another so none is lost", async () => {
    const service = makeService();

    await Promise.all(
      ["Call bank", "Pay rent", "Book flight"].map((title) => service.act({ type: "task.add", title, category: "Home" })),
    );

    const saved = await repo.load();
    expect(saved.tasks.map((t) => t.title)).toEqual(["Call bank", "Pay rent", "Book flight"]);
  });

  it("counts a routine check towards the previous day until the reset hour has passed", async () => {
    let clock = new Date("2026-12-22T09:00:00");
    const service = makeService(() => clock);
    await service.act({ type: "settings.update", settings: { ...emptyState().settings, resetHour: 4 } });
    const { routines } = await service.act({
      type: "routine.create",
      kind: "chain",
      title: "Night routine",
      cadence: { kind: "every_day" },
      steps: [{ title: "Serum", dependsOn: [] }],
    });
    const routine = routines[0];
    if (routine.kind !== "chain") throw new Error("chain expected");

    clock = new Date("2026-12-23T02:00:00");
    const after = await service.act({ type: "routine.checkNode", routineId: routine.id, nodeId: routine.nodes[0].id });

    expect(after.routines[0]).toMatchObject({ nodes: [{ doneOn: "2026-12-22" }] });
  });

  it("leaves the stored state untouched when an action is rejected", async () => {
    const service = makeService();
    await service.act({ type: "task.add", title: "Call bank", category: "Home" });
    const before = await repo.load();

    await expect(service.act({ type: "task.pickUp", taskId: "missing" })).rejects.toThrow(/Unknown task/);

    expect(await repo.load()).toEqual(before);
  });
});
