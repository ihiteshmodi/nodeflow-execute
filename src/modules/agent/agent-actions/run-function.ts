import type { StateService } from "@/modules/state/state-service";
import { ActionError } from "@/shared/errors/action-error";
import { FUNCTIONS, type AgentFunction, type Args } from "./catalog";
import { NameError } from "./find-by-name";

export type AgentReply =
  | { ok: true; message: string; data?: unknown }
  | { ok: false; error: string; choices?: unknown[] };

const empty = (value: unknown) => value === undefined || value === null || value === "" || (Array.isArray(value) && !value.length);

// Small models often send one string where a list is expected, or "true" for true.
function readArguments({ name, parameters: { properties, required } }: AgentFunction, input: unknown): Args {
  const given = input ?? {};
  if (typeof given !== "object" || Array.isArray(given)) throw new ActionError('"arguments" must be an object');

  const args: Args = {};
  for (const [key, raw] of Object.entries(given)) {
    if (!Object.hasOwn(properties, key)) {
      const takes = Object.keys(properties).join(", ") || "nothing";
      throw new ActionError(`${name} has no input called "${key}". It takes: ${takes}`);
    }
    // An empty string clears the notes; anywhere else an empty value means "not given".
    if (empty(raw) && !(key === "details" && raw === "")) continue;
    const { type, enum: options } = properties[key];
    const value = type === "array" && typeof raw === "string" ? [raw] : type === "boolean" && (raw === "true" || raw === "false") ? raw === "true" : raw;
    const fits = type === "array" ? Array.isArray(value) && value.every((v) => typeof v === "string") : typeof value === type;
    if (!fits) throw new ActionError(`"${key}" must be ${type === "array" ? "a list of names" : `a ${type}`}`);
    if (options && !options.includes(value as string)) throw new ActionError(`"${key}" must be one of: ${options.join(", ")}`);
    args[key] = value;
  }

  const missing = required.filter((key) => args[key] === undefined);
  if (missing.length) throw new ActionError(`${name} needs: ${missing.join(", ")}`);
  return args;
}

async function undo(service: StateService): Promise<AgentReply> {
  const last = (await service.getState()).undo.at(-1);
  await service.act({ type: "undo" });
  return { ok: true, message: `Undone: ${last?.label}` };
}

export async function runFunction(service: StateService, name: string, input: unknown): Promise<AgentReply> {
  const fn = FUNCTIONS.find((f) => f.name === name);
  if (!fn) return { ok: false, error: `No function called "${name}"`, choices: FUNCTIONS.map((f) => f.name) };

  try {
    const args = readArguments(fn, input);
    if (fn.kind === "undo") return await undo(service);
    if (fn.kind === "read") return { ok: true, ...fn.run(await service.read(), args) };
    return { ok: true, message: await service.change((view, apply) => fn.run(view, args, apply)) };
  } catch (error) {
    if (!(error instanceof ActionError)) throw error;
    return { ok: false, error: error.message, ...(error instanceof NameError && { choices: error.choices }) };
  }
}
