import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { InvalidSessionError, logPomodoroSession } from "./log-pomodoro-session";

const validBody = {
  itemType: "routine_chain",
  label: "Apply Kojic Acid Serum",
  plannedMinutes: 25,
  elapsedSeconds: 1500,
  completed: true,
  startedAt: "2026-12-22T09:00:00",
  notes: "done",
};

describe("logPomodoroSession", () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "pomodoro-"));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it("creates the log with its header, then files routines under Routine and steps under their pipeline's name", async () => {
    await logPomodoroSession(validBody, dir);
    await logPomodoroSession(
      { ...validBody, itemType: "pipeline", pipelineName: "Build App", label: "Frontend UI", completed: false, notes: "" },
      dir,
    );

    const content = await readFile(path.join(dir, "pomodoro-log.md"), "utf-8");
    const lines = content.split("\n");
    expect(lines[0]).toBe("# pomodoro-log");
    expect(lines[2]).toMatch(/^- \[x\] 2026-12-22 09:00 — 25 min planned, 25:00 elapsed — "Apply Kojic Acid Serum" — Routine — completed — done$/);
    expect(lines[3]).toMatch(/ — "Frontend UI" — Build App — aborted$/);
  });

  it("logs a quick timer under the Quick Task category", async () => {
    const { line } = await logPomodoroSession({ ...validBody, itemType: "quick_task", label: "Reply to bank" }, dir);

    expect(line).toMatch(/ — "Reply to bank" — Quick Task — completed — done$/);
  });

  it("rejects invalid session bodies without writing to the vault", async () => {
    await expect(logPomodoroSession({ ...validBody, label: "   " }, dir)).rejects.toThrow(InvalidSessionError);
    await expect(logPomodoroSession({ ...validBody, plannedMinutes: 0 }, dir)).rejects.toThrow(InvalidSessionError);
    await expect(logPomodoroSession({ ...validBody, itemType: "habit" }, dir)).rejects.toThrow(InvalidSessionError);
    await expect(logPomodoroSession({ ...validBody, itemType: "pipeline" }, dir)).rejects.toThrow(/pipelineName/);

    await expect(readFile(path.join(dir, "pomodoro-log.md"), "utf-8")).rejects.toThrow();
  });
});
