import { localDate, routineDate } from "@/shared/calendar/calendar-day";
import { applyAction, applyTogether, type Action, type ActionContext, type Change } from "./actions";
import type { AppState } from "./app-state";
import type { StateRepository } from "./state-repository";

export interface StateServiceDeps {
  repo: StateRepository;
  now: () => Date;
  newId: () => string;
}

export interface StateView {
  state: AppState;
  today: string;
  routineDay: string;
}

export interface StateService {
  getState(): Promise<AppState>;
  read(): Promise<StateView>;
  act(action: Action): Promise<AppState>;
  // Runs several actions as one change: all are saved, or none. Resolves to the undo wording.
  change(work: (view: StateView, apply: (action: Change) => AppState) => string): Promise<string>;
}

// The repository reads, applies and saves in one step, so rapid requests cannot overwrite each other.
export function createStateService({ repo, now, newId }: StateServiceDeps): StateService {
  const context = (state: AppState): ActionContext => {
    const at = now();
    return { today: localDate(at), routineDay: routineDate(at, state.settings.resetHour), now: at.toISOString(), newId };
  };
  const view = (state: AppState, { today, routineDay = today }: ActionContext): StateView => ({ state, today, routineDay });

  return {
    getState: () => repo.load(),
    async read() {
      const state = await repo.load();
      return view(state, context(state));
    },
    act: (action) => repo.update((state) => applyAction(state, action, context(state))),
    async change(work) {
      let label = "";
      await repo.update((state) => {
        const ctx = context(state);
        const done = applyTogether(state, ctx, (apply) => work(view(state, ctx), apply));
        label = done.label;
        return done.state;
      });
      return label;
    },
  };
}
