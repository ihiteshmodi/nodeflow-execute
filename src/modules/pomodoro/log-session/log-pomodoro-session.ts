import { appendPomodoroEntry } from "./obsidian-pomodoro-log";
import { MAX_PLANNED_MINUTES } from "./session-limits";

export const ITEM_TYPES = ["pipeline", "routine_chain", "routine_stages", "quick_task", "free"] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

// Pipeline steps are filed under their pipeline's name, so time can be totalled per pipeline.
const CATEGORY_BY_ITEM_TYPE: Record<Exclude<ItemType, "pipeline" | "free">, string> = {
  routine_chain: "Routine",
  routine_stages: "Routine",
  quick_task: "Quick Task",
};

export class InvalidSessionError extends Error {}

export interface ParsedSession {
  itemType: ItemType;
  category: string;
  label: string;
  plannedMinutes: number;
  elapsedSeconds: number;
  completed: boolean;
  startedAt: Date;
  notes: string;
}

export function parseSessionInput(body: unknown): ParsedSession {
  if (typeof body !== "object" || body === null) {
    throw new InvalidSessionError("Body must be a JSON object");
  }
  const input = body as Record<string, unknown>;

  if (!ITEM_TYPES.includes(input.itemType as ItemType)) {
    throw new InvalidSessionError(`itemType must be one of: ${ITEM_TYPES.join(", ")}`);
  }
  const itemType = input.itemType as ItemType;
  const label = typeof input.label === "string" ? input.label.trim() : "";
  if (!label) throw new InvalidSessionError("label is required");

  let category: string;
  if (itemType === "pipeline") {
    category = typeof input.pipelineName === "string" ? input.pipelineName.trim() : "";
    if (!category) throw new InvalidSessionError("pipelineName is required for pipeline sessions");
  } else if (itemType === "free") {
    // An empty category is written as "Uncategorized".
    category = typeof input.category === "string" ? input.category.trim() : "";
  } else {
    category = CATEGORY_BY_ITEM_TYPE[itemType];
  }

  const { plannedMinutes, elapsedSeconds } = input;
  if (
    !Number.isInteger(plannedMinutes) ||
    (plannedMinutes as number) < 1 ||
    (plannedMinutes as number) > MAX_PLANNED_MINUTES
  ) {
    throw new InvalidSessionError(`plannedMinutes must be an integer from 1 to ${MAX_PLANNED_MINUTES}`);
  }
  if (!Number.isInteger(elapsedSeconds) || (elapsedSeconds as number) < 0) {
    throw new InvalidSessionError("elapsedSeconds must be a non-negative integer");
  }
  if (typeof input.completed !== "boolean") {
    throw new InvalidSessionError("completed must be a boolean");
  }

  const startedAt = typeof input.startedAt === "string" ? new Date(input.startedAt) : null;
  if (!startedAt || Number.isNaN(startedAt.getTime())) {
    throw new InvalidSessionError("startedAt must be an ISO 8601 date string");
  }

  const notes = typeof input.notes === "string" ? input.notes : "";
  return {
    itemType,
    category,
    label,
    plannedMinutes: plannedMinutes as number,
    elapsedSeconds: elapsedSeconds as number,
    completed: input.completed,
    startedAt,
    notes,
  };
}

export async function logPomodoroSession(
  body: unknown,
  productivityDir: string,
): Promise<{ file: string; line: string }> {
  const session = parseSessionInput(body);
  return appendPomodoroEntry(productivityDir, {
    startedAt: session.startedAt,
    plannedMinutes: session.plannedMinutes,
    elapsedSeconds: session.elapsedSeconds,
    label: session.label,
    category: session.category,
    completed: session.completed,
    notes: session.notes,
  });
}
