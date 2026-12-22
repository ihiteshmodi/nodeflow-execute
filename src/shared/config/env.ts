import path from "node:path";

export const APP_DIR = process.cwd();

// Set NODEFLOW_DATA_DIR to try the app on a copy of your data.
const DATA_DIR = path.resolve(/*turbopackIgnore: true*/ APP_DIR, process.env.NODEFLOW_DATA_DIR || "data");

// App state (tasks, routines, settings) is kept in an LMDB database inside the app.
export const DB_DIR = path.join(DATA_DIR, "db");

// The file used before the database; read once, into an empty database.
export const STATE_FILE = path.join(DATA_DIR, "state.json");
