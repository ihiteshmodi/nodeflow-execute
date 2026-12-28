import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { manifest } from "@/modules/agent/agent-actions/manifest";
import { runFunction, type AgentReply } from "@/modules/agent/agent-actions/run-function";
import { createLmdbStateRepository } from "@/modules/state/lmdb-state-repository";
import type { StateRepository } from "@/modules/state/state-repository";
import { createStateService, type StateService } from "@/modules/state/state-service";
import { createAppStore } from "@/shared/client/app-store";
import { createFakeGateway } from "@/shared/client/fake-app-gateway";

let dir: string;
let repo: StateRepository;
let service: StateService;

beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "nodeflow-agent-"));
  repo = createLmdbStateRepository(path.join(dir, "db"), path.join(dir, "state.json"));
  let ids = 0;
  service = createStateService({ repo, now: () => new Date("2026-12-22T09:00:00"), newId: () => `id-${++ids}` });
  await given("Gate latch", "Home", ["Measure gate", "Buy latch"]);
  await given("Fix fence", "Home");
  await given("Paint shed", "Home");
  await service.act({ type: "task.pickUp", taskId: (await task("Gate latch")).id });
});

afterEach(async () => {
  await repo.close();
  await rm(dir, { recursive: true, force: true });
});

async function given(title: string, category: string, steps: string[] = []) {
  const source = `${title}-${Math.random()}`;
  const blank = { details: "", links: [] };
  await service.act({
    type: "tasks.import",
    tasks: [{ ...blank, title, category, source, steps: steps.map((s) => ({ ...blank, title: s })) }],
  });
}

const tasks = async () => (await service.getState()).tasks;
const names = async () => (await tasks()).map((t) => t.title);
const task = async (title: string) => (await tasks()).find((t) => t.title === title)!;
const steps = async (title: string) => (await task(title)).steps.map((s) => s.title);
const stepState = async (title: string, step: string) => (await task(title)).steps.find((s) => s.title === step)!.state;
const run = (name: string, args: Record<string, unknown> = {}) => runFunction(service, name, args);

async function ok(name: string, args: Record<string, unknown> = {}) {
  const reply = await run(name, args);
  expect(reply).toMatchObject({ ok: true });
  return reply as Extract<AgentReply, { ok: true }>;
}

async function refused(name: string, args: Record<string, unknown>) {
  const before = await service.getState();
  const reply = await run(name, args);
  expect(reply).toMatchObject({ ok: false });
  expect(await service.getState()).toEqual(before);
  return reply as Extract<AgentReply, { ok: false }>;
}

describe("a small agent runs the task board from one address", () => {
  it("finds every function in one place, ready to hand to a model as tools", () => {
    const { tools, examples } = manifest();

    expect(tools.length).toBeGreaterThan(0);
    for (const { type, function: fn } of tools) {
      expect(type).toBe("function");
      expect(fn.description).toMatch(/\.$/);
      const inputs = Object.keys(fn.parameters.properties);
      expect(inputs).toEqual(expect.arrayContaining(Object.keys(examples[fn.name])));
      expect(Object.keys(examples[fn.name])).toEqual(expect.arrayContaining(fn.parameters.required));
    }
  });

  it("renames by name", async () => {
    const reply = await ok("rename", { name: "gate latch", new_name: "Garden gate" });

    expect(await names()).toContain("Garden gate");
    expect(reply.message).toBe('Renamed "Gate latch" to "Garden gate"');
  });

  it("puts loose steps under a new task", async () => {
    await ok("put_under", { task: "Garden work", items: ["Fix fence", "Paint shed"] });

    expect(await steps("Garden work")).toEqual(["Fix fence", "Paint shed"]);
    expect(await names()).toEqual(["Gate latch", "Garden work"]);
  });

  it("puts a loose step under an existing task without ordering unordered steps", async () => {
    await ok("put_under", { task: "Gate latch", items: ["Fix fence"] });

    expect(await steps("Gate latch")).toEqual(["Measure gate", "Buy latch", "Fix fence"]);
    expect(await stepState("Gate latch", "Fix fence")).toBe("ready");
  });

  it("puts items under a category", async () => {
    await ok("set_category", { items: ["Fix fence", "Paint shed"], category: "Garden" });

    expect((await task("Fix fence")).category).toBe("Garden");
    expect((await task("Paint shed")).category).toBe("Garden");
  });

  it("renames a category", async () => {
    await ok("rename_category", { from: "home", to: "House" });

    expect((await task("Gate latch")).category).toBe("House");
  });

  it("changes nothing when a name is used twice, and lets the id choose", async () => {
    await given("Call bank", "Money");
    await given("Call bank", "Home");

    const reply = await refused("rename", { name: "Call bank", new_name: "Call the bank" });

    expect(reply.choices).toEqual([
      expect.objectContaining({ name: "Call bank", category: "Money", id: expect.any(String) }),
      expect.objectContaining({ name: "Call bank", category: "Home", id: expect.any(String) }),
    ]);
    await ok("rename", { name: (reply.choices as { id: string }[])[1].id, new_name: "Call the bank" });
    expect((await task("Call the bank")).category).toBe("Home");
  });

  it("changes nothing when a name is wrong, and suggests the right one", async () => {
    const reply = await refused("finish", { items: ["Gate lach"] });

    expect(reply.choices).toEqual(["Gate latch"]);
  });

  it("does not make a new task out of a mistyped name", async () => {
    const reply = await refused("put_under", { task: "Gate lach", items: ["Fix fence"] });

    expect(reply.error).toContain('Did you mean "Gate latch"?');
  });

  it("keeps the board rules", async () => {
    const reply = await refused("finish", { items: ["Gate latch"] });

    expect(reply.error).toBe("2 steps are still open");
  });

  it("changes nothing when one of several items is wrong", async () => {
    const reply = await refused("put_under", { task: "Garden work", items: ["Fix fence", "No such step"] });

    expect(reply.error).toContain('"No such step"');
  });

  it("deletes without asking", async () => {
    const reply = await ok("delete", { items: ["Paint shed"] });

    expect(await names()).not.toContain("Paint shed");
    expect(reply.message).toBe('Deleted "Paint shed"');
  });

  it("deletes a step of a task", async () => {
    await ok("delete", { items: ["Buy latch"] });

    expect(await steps("Gate latch")).toEqual(["Measure gate"]);
  });

  it("takes back everything one delete call removed", async () => {
    await ok("delete", { items: ["Fix fence", "Paint shed"] });

    await ok("undo");

    expect(await names()).toEqual(["Gate latch", "Fix fence", "Paint shed"]);
  });

  it("can have its change undone", async () => {
    await ok("rename", { name: "Gate latch", new_name: "Garden gate" });

    await service.act({ type: "undo" });

    expect(await names()).toContain("Gate latch");
  });

  it("counts one call as one change", async () => {
    await ok("put_under", { task: "Garden work", items: ["Fix fence", "Paint shed"] });

    await ok("undo");

    expect(await names()).toEqual(["Gate latch", "Fix fence", "Paint shed"]);
    expect((await task("Fix fence")).steps).toEqual([]);
  });

  it("is seen by the open app at its next check", async () => {
    const gateway = createFakeGateway();
    gateway.loadState = () => service.getState();
    const app = createAppStore(gateway);
    await app.load();

    await ok("finish", { items: ["Measure gate"] });
    await app.refresh();

    expect(app.store.get().state.tasks[0].steps[0].state).toBe("done");
  });
});

describe("the other functions", () => {
  it("lists open tasks with their categories", async () => {
    const reply = await ok("list_tasks", { search: "latch" });

    expect(reply.data).toEqual({
      categories: [{ name: "Home", count: 3 }],
      tasks: [{ name: "Gate latch", kind: "task", category: "Home", status: "doing", steps: "0 of 2 done" }],
    });
  });

  it("shows one task with its steps", async () => {
    const reply = await ok("get_task", { name: "Buy latch" });

    expect(reply.data).toMatchObject({ name: "Gate latch", steps: [{ name: "Measure gate", state: "ready" }, { name: "Buy latch" }] });
  });

  it("adds a dated, repeating task", async () => {
    await ok("add_task", { name: "Water plants", category: "home", date: "tomorrow", repeat: "weekly" });

    expect(await task("Water plants")).toMatchObject({
      category: "Home",
      scheduledFor: "2026-12-23",
      repeat: { kind: "weekdays", days: [3] },
    });
  });

  it("orders steps and adds one in between", async () => {
    await ok("order_steps", { task: "Gate latch", steps: ["Measure gate", "Buy latch"] });
    await ok("add_step", { task: "Gate latch", name: "Find a shop", after: "Measure gate" });

    const [measure, buy, shop] = (await task("Gate latch")).steps;
    expect(shop.dependsOn).toEqual([measure.id]);
    expect(buy.dependsOn).toEqual([shop.id]);
  });

  it("reverses an order", async () => {
    await ok("order_steps", { task: "Gate latch", steps: ["Measure gate", "Buy latch"] });
    await ok("order_steps", { task: "Gate latch", steps: ["Buy latch", "Measure gate"] });

    const [measure, buy] = ["Measure gate", "Buy latch"].map((name) => (t: Awaited<ReturnType<typeof task>>) => t.steps.find((s) => s.title === name)!);
    const gate = await task("Gate latch");
    expect(measure(gate).dependsOn).toEqual([buy(gate).id]);
    expect(buy(gate).dependsOn).toEqual([]);
  });

  it("takes a step out of a task", async () => {
    await ok("take_out", { items: ["Buy latch"] });

    expect(await steps("Gate latch")).toEqual(["Measure gate"]);
    expect(await names()).toContain("Buy latch");
  });

  it("writes notes on a step", async () => {
    await ok("set_details", { name: "Buy latch", details: "Size 40 mm" });

    expect((await task("Gate latch")).steps[1].details).toBe("Size 40 mm");
  });

  it("picks up, stars and puts back", async () => {
    await ok("pick_up", { items: ["Fix fence"] });
    await ok("star", { items: ["Fix fence"] });
    expect(await task("Fix fence")).toMatchObject({ starred: true, pickedOn: "2026-12-22" });

    await ok("put_back", { items: ["Fix fence"] });
    expect(await task("Fix fence")).toMatchObject({ starred: false, pickedOn: null });
  });

  it("renames a picked-up one-step task together with its step", async () => {
    await ok("pick_up", { items: ["Fix fence"] });

    await ok("rename", { name: "Fix fence", new_name: "Mend fence" });

    expect(await steps("Mend fence")).toEqual(["Mend fence"]);
  });

  it("counts a name sent twice once", async () => {
    const reply = await ok("put_under", { task: "Gate latch", items: ["Fix fence", "Fix fence"] });

    expect(await steps("Gate latch")).toEqual(["Measure gate", "Buy latch", "Fix fence"]);
    expect(reply.message).toBe('Put "Fix fence" under "Gate latch"');
  });

  it("keeps a shown error on screen when it checks for outside changes", async () => {
    const gateway = createFakeGateway();
    gateway.loadState = () => service.getState();
    const app = createAppStore(gateway);
    await app.load();
    await app.dispatch({ type: "task.pickUp", taskId: "missing" });

    await ok("add_task", { name: "Water plants" });
    await app.refresh();

    expect(app.store.get().error).toContain("Unknown task");
    expect(app.store.get().state.tasks).toHaveLength(4);
  });

  it("marks a step waiting and resumes it", async () => {
    await ok("wait", { name: "Buy latch", note: "delivery" });
    expect(await stepState("Gate latch", "Buy latch")).toBe("waiting");

    await ok("resume", { name: "Buy latch" });
    expect(await stepState("Gate latch", "Buy latch")).toBe("ready");
  });

  it("blocks a step with a reason, lists it and unblocks it", async () => {
    await ok("block", { name: "Buy latch", reason: "Shop is closed" });
    expect((await task("Gate latch")).steps.find((s) => s.title === "Buy latch")).toMatchObject({ state: "blocked", note: "Shop is closed" });
    expect((await ok("list_tasks", { show: "blocked" })).data).toMatchObject({ tasks: [{ name: "Gate latch", held: "blocked" }] });
    expect((await ok("get_task", { name: "Gate latch" })).data).toMatchObject({
      steps: expect.arrayContaining([expect.objectContaining({ name: "Buy latch", blocked_reason: "Shop is closed" })]),
    });

    await ok("resume", { name: "Buy latch" });
    expect(await stepState("Gate latch", "Buy latch")).toBe("ready");
  });

  it.each(["wait", "block"])("can %s a loose step that is only in the backlog", async (name) => {
    await ok(name, { name: "Paint shed" });
    expect((await ok("list_tasks", { show: name === "wait" ? "waiting" : "blocked" })).data).toMatchObject({ tasks: [{ name: "Paint shed" }] });

    await ok("resume", { name: "Paint shed" });
    expect((await task("Paint shed")).waiting).toBeNull();
    expect((await task("Paint shed")).blocked).toBeUndefined();
  });

  it("finishes and reopens a picked-up one-step task by its name", async () => {
    await ok("pick_up", { items: ["Fix fence"] });

    await ok("finish", { items: ["Fix fence"] });
    expect((await task("Fix fence")).doneOn).toBe("2026-12-22");

    await ok("reopen", { items: ["Fix fence"] });
    expect((await task("Fix fence")).doneOn).toBeNull();
  });

  it("gives up a step as won't do", async () => {
    await ok("wont_do", { items: ["Buy latch"] });

    expect(await stepState("Gate latch", "Buy latch")).toBe("wontdo");
    expect((await ok("list_tasks")).data).toMatchObject({ tasks: expect.arrayContaining([expect.objectContaining({ steps: "0 of 2 done, 1 won't do" })]) });
  });

  it("ticks a routine step once, however often it is asked", async () => {
    await service.act({ type: "routine.create", kind: "chain", title: "Skin", cadence: { kind: "every_day" }, steps: [{ title: "Serum", dependsOn: [] }] });

    await ok("tick_routine", { routine: "Skin", step: "Serum" });
    await ok("tick_routine", { routine: "Skin", step: "Serum" });

    expect((await ok("list_routines")).data).toEqual([{ name: "Skin", due_today: true, steps: [{ name: "Serum", done_today: true }] }]);
  });

  it.each([
    ["a function that does not exist", "approve", {}, 'No function called "approve"'],
    ["a missing input", "rename", { name: "Gate latch" }, "rename needs: new_name"],
    ["an input it does not have", "delete", { item: "Gate latch" }, 'delete has no input called "item"'],
    ["a choice that is not offered", "list_tasks", { show: "old" }, '"show" must be one of'],
  ])("explains %s", async (_, name, args, message) => {
    expect((await refused(name, args)).error).toContain(message);
  });
});
