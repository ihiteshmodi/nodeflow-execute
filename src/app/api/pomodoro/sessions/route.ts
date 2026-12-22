import { connection } from "next/server";
import { vaultDir } from "@/shared/composition/state";
import { refuseNonJson } from "@/shared/http/require-json";
import {
  InvalidSessionError,
  logPomodoroSession,
} from "@/modules/pomodoro/log-session/log-pomodoro-session";
import { readPomodoroEntries } from "@/modules/pomodoro/log-session/obsidian-pomodoro-log";

export async function GET(): Promise<Response> {
  await connection();
  try {
    return Response.json(await readPomodoroEntries(await vaultDir()));
  } catch (error) {
    console.error("Failed to read the Pomodoro log", error);
    return Response.json({ error: "Could not read the Obsidian vault" }, { status: 500 });
  }
}

export async function POST(request: Request): Promise<Response> {
  const refused = refuseNonJson(request);
  if (refused) return refused;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Body must be valid JSON" }, { status: 400 });
  }

  try {
    const result = await logPomodoroSession(body, await vaultDir());
    return Response.json({ logged: true, ...result }, { status: 201 });
  } catch (error) {
    if (error instanceof InvalidSessionError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    console.error("Failed to write Pomodoro log to Obsidian", error);
    return Response.json({ error: "Could not write to the Obsidian vault" }, { status: 500 });
  }
}
