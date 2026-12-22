import path from "node:path";

// The Obsidian vault lives inside this repo, so Pomodoro logs stay with the app.
export const PRODUCTIVITY_DIR = path.join(process.cwd(), "vault", "Productivity");
