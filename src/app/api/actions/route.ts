import { ActionError, type Action } from "@/modules/state/actions";
import { stateService } from "@/shared/composition/state";
import { refuseNonJson } from "@/shared/http/require-json";

export async function POST(request: Request): Promise<Response> {
  const refused = refuseNonJson(request);
  if (refused) return refused;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Body must be valid JSON" }, { status: 400 });
  }

  if (typeof body !== "object" || body === null || typeof (body as { type?: unknown }).type !== "string") {
    return Response.json({ error: "Body must be an action with a type" }, { status: 400 });
  }

  try {
    return Response.json(await stateService.act(body as Action));
  } catch (error) {
    if (error instanceof ActionError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    console.error("Failed to apply action", error);
    return Response.json({ error: "Could not save app state" }, { status: 500 });
  }
}
