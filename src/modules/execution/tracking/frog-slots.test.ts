import { describe, expect, it } from "vitest";
import { pickNextPriority, pinFrog, releaseCompleted, type FrogSlots, type Candidate } from "./frog-slots";

const empty: FrogSlots = { primaryId: null, secondaryIds: [] };

describe("pinFrog", () => {
  it("allows one primary and up to two secondary priorities", () => {
    let slots = pinFrog(empty, "p1", "primary");
    slots = pinFrog(slots, "s1", "secondary");
    slots = pinFrog(slots, "s2", "secondary");
    expect(slots).toEqual({ primaryId: "p1", secondaryIds: ["s1", "s2"] });
    expect(() => pinFrog(slots, "s3", "secondary")).toThrow(/full/);
  });

  it("refuses a second primary frog", () => {
    expect(() => pinFrog(pinFrog(empty, "p1", "primary"), "p2", "primary")).toThrow(/primary/);
  });
});

describe("releaseCompleted", () => {
  it("frees a slot only for completed items; initiated items keep their slot", () => {
    const slots: FrogSlots = { primaryId: "p1", secondaryIds: ["s1"] };
    const after = releaseCompleted(slots, new Set(["p1"]));
    expect(after).toEqual({ primaryId: null, secondaryIds: ["s1"] });
  });
});

describe("pickNextPriority", () => {
  const candidates: Candidate[] = [
    { id: "idle", upNext: false, daysIdle: 9, status: "ready" },
    { id: "upnext", upNext: true, daysIdle: 1, status: "ready" },
    { id: "pinned", upNext: false, daysIdle: 20, status: "ready" },
    { id: "done", upNext: true, daysIdle: 5, status: "done" },
  ];

  it("offers Up Next items first, then longest-idle, skipping pinned and done items", () => {
    expect(pickNextPriority(candidates, { primaryId: "pinned", secondaryIds: [] })).toEqual([
      "upnext",
      "idle",
    ]);
  });
});
