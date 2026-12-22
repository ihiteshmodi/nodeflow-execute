// Another website can send plain text to a local server without permission, but not JSON.
// Requiring JSON keeps other sites from writing to this app.
export function refuseNonJson(request: Request): Response | null {
  if (request.headers.get("content-type")?.startsWith("application/json")) return null;
  return Response.json({ error: "Send the body as application/json" }, { status: 415 });
}
