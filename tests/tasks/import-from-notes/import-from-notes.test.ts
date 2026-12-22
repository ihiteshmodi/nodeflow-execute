import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createLmdbStateRepository } from "@/modules/state/lmdb-state-repository";
import type { StateRepository } from "@/modules/state/state-repository";
import { createStateService, type StateService } from "@/modules/state/state-service";
import { importNotes } from "@/modules/tasks/import-notes/import-notes";
import { taskStatus } from "@/modules/tasks/domain/task";

const FILE = "04_Home_Maintenance.md";
const NOTES = `# 04 — Home

## Quick Fixes
- [ ] **Fix the gate:** Replace the latch.
  - [ ] Watch a repair video.
  - [ ] Buy the latch.
    > Size 40 mm
  - [x] Measure it.
- [ ] **Read the guide:** https://example.com/guide
- [x] **Old job:** Already finished.
  - [ ] Left over from the old job
`;

let dir: string;
let repo: StateRepository;
let service: StateService;

beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "notes-"));
  await writeFile(path.join(dir, FILE), NOTES);
  await writeFile(path.join(dir, "_Routing_Rules.md"), "- [ ] Not a task\n");
  let ids = 0;
  repo = createLmdbStateRepository(path.join(dir, "db"), path.join(dir, "state.json"));
  service = createStateService({
    repo,
    now: () => new Date("2026-12-22T09:00:00"),
    newId: () => `id-${++ids}`,
  });
});

afterEach(async () => {
  await repo.close();
  await rm(dir, { recursive: true, force: true });
});

const tasks = async () => (await service.getState()).tasks;
const named = async (title: string) => (await tasks()).find((t) => t.title === title)!;

describe("import from notes", () => {
  it("puts open items in the backlog under the file's category", async () => {
    await importNotes(service, dir);

    expect((await tasks()).map((t) => [t.title, t.category, taskStatus(t)])).toEqual([
      ["Fix the gate", "Home Maintenance", "backlog"],
      ["Read the guide", "Home Maintenance", "backlog"],
    ]);
  });

  it("turns open sub-items into steps with no order", async () => {
    await importNotes(service, dir);

    expect((await named("Fix the gate")).steps.map((s) => [s.title, s.state])).toEqual([
      ["Watch a repair video.", "ready"],
      ["Buy the latch.", "ready"],
    ]);
  });

  it("keeps notes, links and the section", async () => {
    await importNotes(service, dir);

    expect(await named("Read the guide")).toMatchObject({ links: ["https://example.com/guide"] });
    const gate = await named("Fix the gate");
    expect(gate).toMatchObject({ details: "Replace the latch.", section: "Quick Fixes" });
    expect(gate.steps[1].details).toBe("Size 40 mm");
  });

  it("adds nothing the second time", async () => {
    await importNotes(service, dir);
    expect(await importNotes(service, dir)).toEqual({ added: 0 });
    expect(await tasks()).toHaveLength(2);
  });

  it("reports a folder that is not there and changes nothing", async () => {
    await expect(importNotes(service, path.join(dir, "missing"))).rejects.toThrow(/Folder not found/);
    expect(await tasks()).toEqual([]);
  });

  it("never changes the notes", async () => {
    await importNotes(service, dir);
    expect(await readFile(path.join(dir, FILE), "utf-8")).toBe(NOTES);
  });

  it("shortens the name of an item that is only a web address, keeping the full link", async () => {
    await writeFile(path.join(dir, "06_Links.md"), "- [ ] https://www.example.com/reel/abc/?share=xyz\n");
    await importNotes(service, dir);

    expect(await named("example.com/reel/abc")).toMatchObject({ links: ["https://www.example.com/reel/abc/?share=xyz"] });
  });

  it("calls the today file's category Immediate", async () => {
    await writeFile(path.join(dir, "01_Today_Immediate.md"), "- [ ] Pay the mechanic\n");
    await importNotes(service, dir);

    expect((await named("Pay the mechanic")).category).toBe("Immediate");
  });
});
