import { stateService } from "@/shared/composition/state";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  try {
    return Response.json(await stateService.getState());
  } catch (error) {
    console.error("Failed to load app state", error);
    return Response.json({ error: "Could not load app state" }, { status: 500 });
  }
}
