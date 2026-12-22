import type { Action } from "@/modules/state/actions";
import type { AppState } from "@/modules/state/app-state";
import type { ItemType } from "@/modules/pomodoro/log-session/log-pomodoro-session";
import type { LoggedSession } from "@/modules/pomodoro/log-session/pomodoro-log-line";

export interface SessionLog {
  itemType: ItemType;
  label: string;
  pipelineName?: string;
  category?: string;
  plannedMinutes: number;
  elapsedSeconds: number;
  completed: boolean;
  startedAt: string; // ISO 8601
  notes?: string;
}

export interface AppGateway {
  loadState(): Promise<AppState>;
  act(action: Action): Promise<AppState>;
  logSession(session: SessionLog): Promise<void>;
  loadSessions(): Promise<LoggedSession[]>;
}

export class GatewayError extends Error {}

const TIMEOUT_MS = 10_000;

// Writes are not retried: a repeated action or log line would be applied twice.
export function createHttpGateway(fetchFn: typeof fetch = (input, init) => fetch(input, init)): AppGateway {
  async function call(url: string, init?: RequestInit): Promise<unknown> {
    let response: Response;
    try {
      response = await fetchFn(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
    } catch {
      throw new GatewayError("Cannot reach the app server");
    }
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const message = (body as { error?: string } | null)?.error;
      throw new GatewayError(message ?? `Request failed (${response.status})`);
    }
    return body;
  }

  const post = (url: string, payload: unknown) =>
    call(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });

  return {
    loadState: async () => (await call("/api/state")) as AppState,
    act: async (action) => (await post("/api/actions", action)) as AppState,
    logSession: async (session) => {
      await post("/api/pomodoro/sessions", session);
    },
    loadSessions: async () => (await call("/api/pomodoro/sessions")) as LoggedSession[],
  };
}
