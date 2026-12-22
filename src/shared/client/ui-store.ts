import type { DashboardFilter } from "@/modules/tasks/dashboard/dashboard-presenter";
import { createObservable } from "./observable";

// Which panels are open. Shared because the top bar opens things that live on the page.
export interface UiSnapshot {
  filter: DashboardFilter;
  panel: { taskId: string; stepId: string | null } | null; // details of a task, or of one of its steps
  routineEditor: { id: string | null } | null; // id null creates a new one
}

export const initialUi: UiSnapshot = { filter: "all", panel: null, routineEditor: null };

export function createUiStore() {
  const store = createObservable<UiSnapshot>(initialUi);
  const patch = (changes: Partial<UiSnapshot>) => store.set({ ...store.get(), ...changes });
  return {
    store,
    setFilter: (filter: DashboardFilter) => patch({ filter }),
    openPanel: (panel: UiSnapshot["panel"]) => patch({ panel }),
    editRoutine: (routineEditor: UiSnapshot["routineEditor"]) => patch({ routineEditor }),
  };
}

export type UiStore = ReturnType<typeof createUiStore>;
