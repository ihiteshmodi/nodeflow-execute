import { ActionError, applyAction } from "@/modules/state/actions";
import { emptyState, type AppState } from "@/modules/state/app-state";
import { parseSessionInput } from "@/modules/pomodoro/log-session/log-pomodoro-session";
import { formatPomodoroLine, parsePomodoroLine } from "@/modules/pomodoro/log-session/pomodoro-log-line";
import { GatewayError, type AppGateway, type SessionLog } from "./app-gateway";

// In-memory gateway for tests. It reuses the real reducer and validation, and passes the same contract spec.
export function createFakeGateway(options: { state?: AppState; today?: string } = {}) {
  let state = options.state ?? emptyState();
  const today = options.today ?? "2026-12-22";
  let ids = 0;
  const sessions: SessionLog[] = [];

  const gateway: AppGateway & { sessions: SessionLog[]; failLogging: boolean } = {
    sessions,
    failLogging: false,
    loadState: async () => state,
    async act(action) {
      try {
        state = applyAction(state, action, { today, now: `${today}T09:00:00.000Z`, newId: () => `id-${++ids}` });
      } catch (error) {
        if (error instanceof ActionError) throw new GatewayError(error.message);
        throw error;
      }
      return state;
    },
    async logSession(session) {
      if (gateway.failLogging) throw new GatewayError("Could not write to the Obsidian vault");
      try {
        parseSessionInput(session);
      } catch (error) {
        throw new GatewayError((error as Error).message);
      }
      sessions.push(session);
    },
    async loadSessions() {
      return sessions.flatMap((session) => {
        const parsed = parseSessionInput(session);
        return parsePomodoroLine(formatPomodoroLine(parsed)) ?? [];
      });
    },
  };
  return gateway;
}
