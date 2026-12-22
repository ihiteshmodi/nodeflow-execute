import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createFakeGateway } from "./fake-app-gateway";
import { createHttpGateway, GatewayError, type AppGateway } from "./app-gateway";

const session = {
  itemType: "quick_task" as const,
  label: "Quick task",
  plannedMinutes: 2,
  elapsedSeconds: 120,
  completed: true,
  startedAt: "2026-12-22T09:00:00.000Z",
};

function gatewayContract(name: string, make: () => Promise<AppGateway>) {
  describe(`${name} gateway contract`, () => {
    it("applies an action and returns it on the next load", async () => {
      const gateway = await make();
      const after = await gateway.act({ type: "quick.add", text: "Call bank" });

      expect(after.quickTasks.at(-1)).toMatchObject({ title: "Call bank", checked: false });
      expect((await gateway.loadState()).quickTasks).toEqual(after.quickTasks);
    });

    it("rejects a domain error with its message and leaves state unchanged", async () => {
      const gateway = await make();
      const before = await gateway.loadState();

      await expect(gateway.act({ type: "pipeline.defer", pipelineId: "nope" })).rejects.toThrow(/Unknown pipeline/);
      expect(await gateway.loadState()).toEqual(before);
    });

    it("returns a logged session when the log is read back", async () => {
      const gateway = await make();
      await gateway.logSession({ ...session, label: "Read back" });

      expect((await gateway.loadSessions()).at(-1)).toMatchObject({ label: "Read back", category: "Quick Task", elapsedSeconds: 120 });
    });

    it("accepts a valid Pomodoro session and rejects an invalid one", async () => {
      const gateway = await make();
      await expect(gateway.logSession(session)).resolves.toBeUndefined();
      await expect(gateway.logSession({ ...session, plannedMinutes: 0 })).rejects.toThrow(GatewayError);
    });
  });
}

gatewayContract("fake", async () => createFakeGateway());

// The real gateway runs against the real route handlers, with the app's files in a temp folder.
describe("http", () => {
  let dir: string;

  beforeAll(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "gateway-"));
    vi.spyOn(process, "cwd").mockReturnValue(dir);
    vi.doMock("next/server", () => ({ connection: async () => undefined }));
    vi.resetModules();
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await rm(dir, { recursive: true, force: true });
  });

  gatewayContract("http", async () => {
    const routes = await appRoutes();
    return createHttpGateway((input, init) => routes[String(input)](new Request(`http://app${input}`, init)));
  });

  // A page on another site can post plain text to a local server without asking; it cannot post JSON.
  it.each(["/api/actions", "/api/pomodoro/sessions"])("refuses a plain-text write to %s", async (url) => {
    const routes = await appRoutes();
    const response = await routes[url](new Request(`http://app${url}`, { method: "POST", body: '{"type":"quick.sweepAll"}' }));

    expect(response.status).toBe(415);
  });

  it("writes the Pomodoro log into the vault folder chosen in settings", async () => {
    const routes = await appRoutes();
    const gateway = createHttpGateway((input, init) => routes[String(input)](new Request(`http://app${input}`, init)));
    const { settings } = await gateway.loadState();
    await gateway.act({ type: "settings.update", settings: { ...settings, vaultPath: "my-notes" } });

    await gateway.logSession(session);

    expect(await readFile(path.join(dir, "my-notes", "pomodoro-log.md"), "utf-8")).toContain('"Quick task" — Quick Task');
  });
});

async function appRoutes(): Promise<Record<string, (request: Request) => Promise<Response>>> {
  return {
    "/api/state": (await import("@/app/api/state/route")).GET,
    "/api/actions": (await import("@/app/api/actions/route")).POST,
    "/api/pomodoro/sessions": async (request) => {
      const route = await import("@/app/api/pomodoro/sessions/route");
      return request.method === "GET" ? route.GET() : route.POST(request);
    },
  };
}
