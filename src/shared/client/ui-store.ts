import { createObservable } from "./observable";

// Which panels are open. Shared because the top bar opens things that live on the page.
export interface UiSnapshot {
  readyOnly: boolean;
  review: "queue" | { pipelineId: string; stepId: string } | null;
  quickOpen: boolean;
  builder: { kind: "pipeline" | "routine"; id: string | null } | null; // id null creates a new one
  dismissedCallouts: ReadonlySet<string>;
}

export const initialUi: UiSnapshot = {
  readyOnly: false,
  review: null,
  quickOpen: false,
  builder: null,
  dismissedCallouts: new Set(),
};

export function createUiStore() {
  const store = createObservable<UiSnapshot>(initialUi);
  const patch = (changes: Partial<UiSnapshot>) => store.set({ ...store.get(), ...changes });
  return {
    store,
    toggleReadyOnly: () => patch({ readyOnly: !store.get().readyOnly }),
    openReview: (review: UiSnapshot["review"]) => patch({ review }),
    setQuickOpen: (quickOpen: boolean) => patch({ quickOpen }),
    openBuilder: (builder: UiSnapshot["builder"]) => patch({ builder }),
    dismissCallout: (key: string) => patch({ dismissedCallouts: new Set([...store.get().dismissedCallouts, key]) }),
  };
}

export type UiStore = ReturnType<typeof createUiStore>;
