import type { Action } from "@/modules/state/actions";
import { emptyState, type AppState } from "@/modules/state/app-state";
import type { AppGateway } from "./app-gateway";
import { createObservable } from "./observable";

export interface AppSnapshot {
  status: "loading" | "ready" | "failed";
  state: AppState;
  error: string | null;
}

export const initialSnapshot: AppSnapshot = { status: "loading", state: emptyState(), error: null };

export function createAppStore(gateway: AppGateway) {
  const store = createObservable<AppSnapshot>(initialSnapshot);
  let queue: Promise<unknown> = Promise.resolve();

  // Requests go out one at a time, so an older response can never overwrite a newer one.
  function serial<T>(task: () => Promise<T>): Promise<T> {
    const run = queue.then(task);
    queue = run.catch(() => undefined);
    return run;
  }

  return {
    store,
    load: () =>
      serial(async () => {
        try {
          store.set({ status: "ready", state: await gateway.loadState(), error: null });
        } catch (error) {
          const { status, state } = store.get();
          store.set({ status: status === "ready" ? "ready" : "failed", state, error: (error as Error).message });
        }
      }),
    // Resolves to false when the server rejected the action; the message is shown to the user.
    dispatch: (action: Action) =>
      serial(async () => {
        try {
          store.set({ status: "ready", state: await gateway.act(action), error: null });
          return true;
        } catch (error) {
          store.set({ ...store.get(), error: (error as Error).message });
          return false;
        }
      }),
    // Picks up changes made elsewhere (an agent, the notes import) without clearing what is on screen.
    refresh: () =>
      serial(async () => {
        try {
          const state = await gateway.loadState();
          const current = store.get();
          if (current.status === "ready" && JSON.stringify(state) === JSON.stringify(current.state)) return;
          store.set({ status: "ready", state, error: current.status === "ready" ? current.error : null });
        } catch {
          // The next click or focus reports a server that cannot be reached.
        }
      }),
    clearError: () => store.set({ ...store.get(), error: null }),
  };
}

export type AppStore = ReturnType<typeof createAppStore>;
