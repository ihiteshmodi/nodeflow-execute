import type { AppState } from "./app-state";

export type RecordKey = string | [kind: "task" | "routine", id: string];

export interface RecordChanges {
  put: [RecordKey, unknown][];
  remove: RecordKey[];
}

export const ORDER_KEYS = { task: "taskOrder", routine: "routineOrder" } as const;

// What to write so the stored records match `after`. The reducer keeps untouched entries as the same
// object, so comparing by identity finds what changed. `before` is null for a database never written to.
export function recordChanges(before: AppState | null, after: AppState): RecordChanges {
  const put: RecordChanges["put"] = [];
  const remove: RecordKey[] = [];

  for (const [kind, list] of [["task", "tasks"], ["routine", "routines"]] as const) {
    const old: readonly { id: string }[] = before?.[list] ?? [];
    const gone = new Map(old.map((item) => [item.id, item]));
    for (const item of after[list]) {
      if (gone.get(item.id) !== item) put.push([[kind, item.id], item]);
      gone.delete(item.id);
    }
    for (const id of gone.keys()) remove.push([kind, id]);
    const order = after[list].map((item) => item.id);
    if (!before || order.join() !== old.map((item) => item.id).join()) put.push([ORDER_KEYS[kind], order]);
  }

  if (after.extraCategories !== before?.extraCategories) put.push(["extraCategories", after.extraCategories]);
  if (after.settings !== before?.settings) put.push(["settings", after.settings]);
  if (after.undo !== before?.undo) put.push(["undo", after.undo]);
  if (after.redo !== before?.redo) put.push(["redo", after.redo]);
  return { put, remove };
}
