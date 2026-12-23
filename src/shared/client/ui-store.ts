import type { DashboardFilter } from "@/modules/tasks/dashboard/dashboard-presenter";
import type { FocusKind } from "@/modules/tasks/focus-moment/focus-moment";
import type { GroupFilter } from "@/modules/tasks/domain/groups";
import type { Recurrence } from "@/modules/execution/recurrence/recurrence";
import { createObservable } from "./observable";

type Panel = {
  taskId: string;
  stepId: string | null;
  // How the window was left, for "Back": how far down, and whether finished steps were unfolded.
  scroll?: number;
  unfolded?: boolean;
};

// Which panels are open. Shared because the top bar opens things that live on the page.
export interface UiSnapshot {
  filter: DashboardFilter;
  group: GroupFilter; // the backlog and "Pick up a task" show this one
  panel: Panel | null; // details of a task, or of one of its steps
  history: Panel[]; // the windows the open one was reached from, for "Back"
  // id null creates a new one; `cadence` opens the editor on that kind of schedule
  routineEditor: { id: string | null; cadence?: "custom" | "interval"; schedule?: Recurrence } | null;
  zoom: number; // size of the dashboard's left side, in percent
  focus: string[] | null; // Focus moment: the ticked tasks, none meaning all; null when it is off
  ticked: string[]; // the tasks ticked on their cards for Focus moment
  needsEarlier: boolean; // how "Needs earlier steps done" was left when a step was last added
  focusKind: FocusKind;
}

export const ZOOM = { min: 70, max: 150, step: 10 };

export const initialUi: UiSnapshot = { filter: "all", group: "focus", panel: null, history: [], routineEditor: null, zoom: 100, focus: null, ticked: [], needsEarlier: false, focusKind: "blur" };

type Remembered = "group" | "zoom" | "focus" | "ticked" | "needsEarlier" | "focusKind";

export interface UiMemory {
  load: (key: Remembered) => unknown;
  save: (key: Remembered, value: UiSnapshot[Remembered]) => void;
}

const forgetful: UiMemory = { load: () => null, save: () => {} };

export function createUiStore(memory: UiMemory = forgetful) {
  const store = createObservable<UiSnapshot>(initialUi);
  const patch = (changes: Partial<UiSnapshot>) => store.set({ ...store.get(), ...changes });
  const keep = <K extends Remembered>(key: K, value: UiSnapshot[K]) => {
    patch({ [key]: value });
    memory.save(key, value);
  };
  const sized = (zoom: number) => Math.min(ZOOM.max, Math.max(ZOOM.min, zoom));
  const ids = (saved: unknown[]) => saved.filter((id) => typeof id === "string");
  // A window opened from a page, or closed, has nothing to go back to.
  let top = 0; // how far down the open window is; kept out of the snapshot so scrolling redraws nothing
  const openPanel = (panel: Panel | null) => {
    top = 0;
    patch({ panel, history: [] });
  };
  const back = () => {
    const { history } = store.get();
    const previous = history.at(-1);
    if (!previous) return;
    top = previous.scroll ?? 0;
    patch({ panel: previous, history: history.slice(0, -1) });
  };
  return {
    store,
    setFilter: (filter: DashboardFilter) => patch({ filter }),
    showGroup: (group: GroupFilter) => keep("group", group),
    resize: (direction: 1 | -1) => keep("zoom", sized(store.get().zoom + direction * ZOOM.step)),
    tick: (taskId: string, on: boolean) => {
      const others = store.get().ticked.filter((id) => id !== taskId);
      keep("ticked", on ? [...others, taskId] : others);
    },
    clearTicks: () => keep("ticked", []),
    setNeedsEarlier: (on: boolean) => keep("needsEarlier", on),
    setFocusKind: (kind: FocusKind) => keep("focusKind", kind),
    startFocus: (ticked: string[]) => keep("focus", ticked),
    endFocus: () => keep("focus", null),
    // Called in the browser only, after the first render.
    restore: () => {
      const group = memory.load("group");
      if (group === "focus" || group === "extra" || group === "all") patch({ group });
      const zoom = memory.load("zoom");
      if (typeof zoom === "number") patch({ zoom: sized(zoom) });
      const focus = memory.load("focus");
      if (Array.isArray(focus)) patch({ focus: ids(focus) });
      const ticked = memory.load("ticked");
      if (Array.isArray(ticked)) patch({ ticked: ids(ticked) });
      const needsEarlier = memory.load("needsEarlier");
      if (typeof needsEarlier === "boolean") patch({ needsEarlier });
      const focusKind = memory.load("focusKind");
      if (focusKind === "blur" || focusKind === "filter") patch({ focusKind });
    },
    openPanel,
    // Opened from inside the window that is showing.
    openInside: (panel: Panel) => {
      const { panel: from, history } = store.get();
      patch({ panel, history: from ? [...history, { ...from, scroll: top || undefined }] : history });
      top = 0;
    },
    scrolled: (position: number) => {
      top = position;
    },
    unfold: (unfolded: boolean) => {
      const { panel } = store.get();
      if (panel) patch({ panel: { ...panel, unfolded } });
    },
    back,
    // Going up by name is the same as "Back" when that is where this window came from.
    backTo: (panel: Panel) => {
      const previous = store.get().history.at(-1);
      if (previous?.taskId === panel.taskId && previous.stepId === panel.stepId) back();
      else openPanel(panel);
    },
    editRoutine: (routineEditor: UiSnapshot["routineEditor"]) => patch({ routineEditor }),
  };
}

export type UiStore = ReturnType<typeof createUiStore>;
