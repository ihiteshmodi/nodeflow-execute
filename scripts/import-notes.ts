// One-time copy of a notes folder into the app: npm run import -- "<folder>"
import path from "node:path";
import { importNotes } from "@/modules/tasks/import-notes/import-notes";
import { stateService } from "@/shared/composition/state";

const folder = process.argv[2];
if (!folder) {
  console.error('Give the notes folder: npm run import -- "<folder>"');
  process.exit(1);
}

try {
  const { added } = await importNotes(stateService, path.resolve(folder));
  console.log(`Added ${added} tasks to the backlog.`);
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}
