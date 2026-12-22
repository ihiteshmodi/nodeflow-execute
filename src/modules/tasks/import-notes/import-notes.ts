import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { StateService } from "@/modules/state/state-service";
import { ActionError } from "@/shared/errors/action-error";
import { parseNotes } from "./parse-notes";

// Reads the notes once. Files starting with "_" hold instructions, not tasks.
export async function importNotes(service: StateService, folder: string): Promise<{ added: number }> {
  let names: string[];
  try {
    names = await readdir(folder);
  } catch {
    throw new ActionError(`Folder not found: ${folder}`);
  }

  const files = names.filter((n) => n.endsWith(".md") && !n.startsWith("_")).sort();
  const tasks = [];
  for (const file of files) tasks.push(...parseNotes(file, await readFile(path.join(folder, file), "utf-8")));

  const before = (await service.getState()).tasks.length;
  const after = await service.act({ type: "tasks.import", tasks });
  return { added: after.tasks.length - before };
}
