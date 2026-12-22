import { connection } from "next/server";
import { stateService } from "@/shared/composition/state";

export async function GET(): Promise<Response> {
  // Read state per request, never at build time. Kept outside try so the catch cannot swallow Next's prerender signal.
  await connection();
  try {
    return Response.json(await stateService.getState());
  } catch (error) {
    console.error("Failed to load app state", error);
    return Response.json({ error: "Could not load app state" }, { status: 500 });
  }
}
