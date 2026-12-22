import path from "node:path";

// The Obsidian vault lives inside this repo, so Pomodoro logs stay with the app.
export const PRODUCTIVITY_DIR = path.join(process.cwd(), "vault", "Productivity");

// App state (pipelines, routines, quick tasks, frog slots) is kept in a local JSON file.
export const STATE_FILE = path.join(process.cwd(), "data", "state.json");
