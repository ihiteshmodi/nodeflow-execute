import { localDate, routineDate } from "@/shared/calendar/calendar-day";
import { applyAction, type Action } from "./actions";
import type { AppState } from "./app-state";
import type { StateRepository } from "./fs-state-repository";

export interface StateServiceDeps {
  repo: StateRepository;
  now: () => Date;
  newId: () => string;
}

export interface StateService {
  getState(): Promise<AppState>;
  act(action: Action): Promise<AppState>;
}

// Actions run one at a time: each reads, applies and saves before the next starts,
// so rapid clicks cannot overwrite each other.
export function createStateService({ repo, now, newId }: StateServiceDeps): StateService {
  let queue: Promise<unknown> = Promise.resolve();

  const serial = <T>(task: () => Promise<T>): Promise<T> => {
    const run = queue.then(task);
    queue = run.catch(() => undefined);
    return run;
  };

  return {
    getState: () => repo.load(),
    act: (action) =>
      serial(async () => {
        const at = now();
        const state = await repo.load();
        const next = applyAction(state, action, {
          today: localDate(at),
          routineDay: routineDate(at, state.settings.resetHour),
          now: at.toISOString(),
          newId,
        });
        await repo.save(next);
        return next;
      }),
  };
}
