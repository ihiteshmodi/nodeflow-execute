import { open, type RootDatabase } from "lmdb";
import { emptyState, type AppState, type Routine, type Settings } from "./app-state";
import { asHistory } from "./undo";
import { readStateFile } from "./state-file";
import { ORDER_KEYS, recordChanges, type RecordKey } from "./state-records";
import type { StateRepository } from "./state-repository";
import { openOldLocks } from "@/modules/tasks/domain/step-graph";
import type { Task } from "@/modules/tasks/domain/task";

// LMDB runs inside the app. It may be open in several processes (the app and the notes import);
// it lets one of them write at a time, so reading and writing in one transaction loses nothing.
export function createLmdbStateRepository(dir: string, oldFile: string): StateRepository {
  let db: RootDatabase<unknown, RecordKey> | null = null;

  function write(before: AppState | null, after: AppState) {
    const { put, remove } = recordChanges(before, after);
    for (const [key, value] of put) db!.putSync(key, value);
    for (const key of remove) db!.removeSync(key);
  }

  // Opened on first use, so building the app never creates a database.
  function ready() {
    if (db) return db;
    const opened = open<unknown, RecordKey>({ path: dir, encoding: "json" });
    db = opened;
    try {
      // A new database takes over the data of the old JSON file, once.
      opened.transactionSync(() => {
        if (!opened.doesExist("settings")) write(null, readStateFile(oldFile) ?? emptyState());
      });
    } catch (error) {
      db = null;
      void opened.close();
      throw error;
    }
    return opened;
  }

  function read(): AppState {
    const all = <T>(kind: keyof typeof ORDER_KEYS) =>
      (db!.get(ORDER_KEYS[kind]) as string[]).map((id) => db!.get([kind, id]) as T);
    return {
      tasks: all<Task>("task").map(openOldLocks),
      routines: all<Routine>("routine"),
      // Absent in a database written by an earlier version.
      extraCategories: (db!.get("extraCategories") as string[] | undefined) ?? [],
      settings: db!.get("settings") as Settings,
      undo: asHistory(db!.get("undo")),
      redo: asHistory(db!.get("redo")),
    };
  }

  return {
    async load() {
      // See what another process saved a moment ago.
      ready().resetReadTxn();
      return read();
    },
    async update(change) {
      return ready().transactionSync(() => {
        const before = read();
        const after = change(before);
        if (after !== before) write(before, after);
        return after;
      });
    },
    async close() {
      await db?.close();
      db = null;
    },
  };
}
