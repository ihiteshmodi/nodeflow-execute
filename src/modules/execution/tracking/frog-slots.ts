export interface FrogSlots {
  primaryId: string | null;
  secondaryIds: string[];
}

export interface Candidate {
  id: string;
  upNext: boolean;
  daysIdle: number;
  status: "locked" | "ready" | "initiated" | "done";
}

const MAX_SECONDARY = 2;

export function pinFrog(slots: FrogSlots, id: string, role: "primary" | "secondary"): FrogSlots {
  if (role === "primary") {
    if (slots.primaryId) throw new Error("A primary frog is already pinned");
    return { ...slots, primaryId: id };
  }
  if (slots.secondaryIds.length >= MAX_SECONDARY) throw new Error("Secondary priorities are full");
  return { ...slots, secondaryIds: [...slots.secondaryIds, id] };
}

// Only completed items free their slot. Initiated items keep it until verified.
export function releaseCompleted(slots: FrogSlots, doneIds: Set<string>): FrogSlots {
  return {
    primaryId: slots.primaryId && doneIds.has(slots.primaryId) ? null : slots.primaryId,
    secondaryIds: slots.secondaryIds.filter((id) => !doneIds.has(id)),
  };
}

// Up Next first, then longest-idle. Pinned and finished items are never offered.
export function pickNextPriority(candidates: Candidate[], slots: FrogSlots): string[] {
  const pinned = new Set([slots.primaryId, ...slots.secondaryIds]);
  return candidates
    .filter((c) => c.status !== "done" && !pinned.has(c.id))
    .sort((a, b) => Number(b.upNext) - Number(a.upNext) || b.daysIdle - a.daysIdle)
    .map((c) => c.id);
}
