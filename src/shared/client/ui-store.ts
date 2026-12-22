import type { DashboardFilter } from "@/modules/tasks/dashboard/dashboard-presenter";
import type { GroupFilter } from "@/modules/tasks/domain/groups";
import type { Recurrence } from "@/modules/execution/recurrence/recurrence";
import { createObservable } from "./observable";

// Which panels are open. Shared because the top bar opens things that live on the page.
export interface UiSnapshot {
  filter: DashboardFilter;
  group: GroupFilter; // the backlog and "Pick up a task" show this one
  panel: { taskId: string; stepId: string | null } | null; // details of a task, or of one of its steps
  // id null creates a new one; `cadence` opens the editor on that kind of schedule
  routineEditor: { id: string | null; cadence?: "custom" | "interval"; schedule?: Recurrence } | null;
}

export const initialUi: UiSnapshot = { filter: "all", group: "focus", panel: null, routineEditor: null };

export interface UiMemory {
  load: () => string | null;
  save: (group: string) => void;
}

const forgetful: UiMemory = { load: () => null, save: () => {} };

export function createUiStore(memory: UiMemory = forgetful) {
  const store = createObservable<UiSnapshot>(initialUi);
  const patch = (changes: Partial<UiSnapshot>) => store.set({ ...store.get(), ...changes });
  return {
    store,
    setFilter: (filter: DashboardFilter) => patch({ filter }),
    showGroup: (group: GroupFilter) => {
      patch({ group });
      memory.save(group);
    },
    // Called in the browser only, after the first render.
    restore: () => {
      const saved = memory.load();
      if (saved === "focus" || saved === "extra" || saved === "all") patch({ group: saved });
    },
    openPanel: (panel: UiSnapshot["panel"]) => patch({ panel }),
    editRoutine: (routineEditor: UiSnapshot["routineEditor"]) => patch({ routineEditor }),
  };
}

export type UiStore = ReturnType<typeof createUiStore>;
