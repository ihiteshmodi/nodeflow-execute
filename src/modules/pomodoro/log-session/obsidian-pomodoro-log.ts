import { appendFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { formatPomodoroLine, type PomodoroLogEntry } from "./pomodoro-log-line";

export const POMODORO_LOG_FILE = "pomodoro-log.md";
const LOG_HEADER = "# pomodoro-log\n\n";

// Appends one line to the vault's shared pomodoro-log.md, creating it with the companion's header if missing.
export async function appendPomodoroEntry(
  productivityDir: string,
  entry: PomodoroLogEntry,
): Promise<{ file: string; line: string }> {
  await mkdir(productivityDir, { recursive: true });
  const file = path.join(productivityDir, POMODORO_LOG_FILE);

  try {
    await writeFile(file, LOG_HEADER, { encoding: "utf-8", flag: "wx" });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }

  const line = formatPomodoroLine(entry);
  await appendFile(file, `${line}\n`, "utf-8");
  return { file, line };
}
