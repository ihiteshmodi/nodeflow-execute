import { PRODUCTIVITY_DIR } from "@/shared/config/env";
import {
  InvalidSessionError,
  logPomodoroSession,
} from "@/modules/pomodoro/log-session/log-pomodoro-session";

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Body must be valid JSON" }, { status: 400 });
  }

  try {
    const result = await logPomodoroSession(body, PRODUCTIVITY_DIR);
    return Response.json({ logged: true, ...result }, { status: 201 });
  } catch (error) {
    if (error instanceof InvalidSessionError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    console.error("Failed to write Pomodoro log to Obsidian", error);
    return Response.json({ error: "Could not write to the Obsidian vault" }, { status: 500 });
  }
}
