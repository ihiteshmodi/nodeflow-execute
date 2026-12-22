import { manifest } from "@/modules/agent/agent-actions/manifest";
import { runFunction } from "@/modules/agent/agent-actions/run-function";
import { stateService } from "@/shared/composition/state";
import { refuseNonJson } from "@/shared/http/require-json";

// The one address for an agent: GET lists the functions, POST runs one.
export async function GET(): Promise<Response> {
  return Response.json(manifest());
}

export async function POST(request: Request): Promise<Response> {
  const refused = refuseNonJson(request);
  if (refused) return refused;

  let body: { name?: unknown; arguments?: unknown } | null;
  try {
    body = await request.json();
    // Some model runners send the arguments as a JSON string.
    if (typeof body?.arguments === "string") body.arguments = JSON.parse(body.arguments || "{}");
  } catch {
    return Response.json({ ok: false, error: "Body and arguments must be valid JSON" }, { status: 400 });
  }
  if (typeof body?.name !== "string") {
    return Response.json({ ok: false, error: 'Body must be {"name": "<function>", "arguments": {...}}' }, { status: 400 });
  }

  try {
    const reply = await runFunction(stateService, body.name, body.arguments);
    return Response.json(reply, { status: reply.ok ? 200 : 400 });
  } catch (error) {
    console.error("Agent function failed", error);
    return Response.json({ ok: false, error: "Could not save app state" }, { status: 500 });
  }
}
