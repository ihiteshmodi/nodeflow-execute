import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { emptyState } from "./app-state";
import { createFsStateRepository } from "./fs-state-repository";
import { createStateService } from "./state-service";

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "nodeflow-service-"));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

function makeService() {
  let n = 0;
  const repo = createFsStateRepository(path.join(dir, "state.json"));
  const service = createStateService({
    repo,
    now: () => new Date("2026-12-22T09:00:00"),
    newId: () => `id-${++n}`,
  });
  return { service, repo };
}

describe("state service", () => {
  it("applies concurrent actions one after another so none is lost", async () => {
    const { service, repo } = makeService();

    await Promise.all([
      service.act({ type: "quick.add", text: "Call bank" }),
      service.act({ type: "quick.add", text: "Pay rent" }),
      service.act({ type: "quick.add", text: "Book flight" }),
    ]);

    const saved = await repo.load();
    expect(saved.quickTasks.map((t) => t.title)).toEqual(["Call bank", "Pay rent", "Book flight"]);
  });

  it("leaves the stored state untouched when an action is rejected", async () => {
    const { service, repo } = makeService();
    await service.act({ type: "quick.add", text: "Call bank" });

    await expect(service.act({ type: "pipeline.defer", pipelineId: "missing" })).rejects.toThrow(/Unknown pipeline/);

    expect(await repo.load()).toMatchObject({ ...emptyState(), quickTasks: [{ title: "Call bank" }] });
  });
});
