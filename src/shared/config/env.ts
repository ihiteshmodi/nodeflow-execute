import path from "node:path";

export const APP_DIR = process.cwd();

// App state (pipelines, routines, quick tasks, frog slots, settings) is kept in a local JSON file.
export const STATE_FILE = path.join(APP_DIR, "data", "state.json");
