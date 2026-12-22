import { FUNCTIONS } from "./catalog";

// What GET /api/agent returns. `tools` is in the tool-calling format that local model runners accept.
export function manifest() {
  return {
    how_to_call: 'Send POST /api/agent with {"name": "<function>", "arguments": {...}} as application/json.',
    rules: [
      "Refer to tasks, steps and routines by their names. If unsure of a name, call list_tasks with a search or a category.",
      "A loose step is a single to-do. A task is a named result made of steps. Both sit in a category.",
      'If a reply has "ok": false, nothing was changed. Read "error" and "choices", then try again.',
      "When a name is used twice, send the id from choices instead of the name.",
      "One call is one change. undo takes back the newest change; call it again to go further back.",
    ],
    tools: FUNCTIONS.map(({ name, description, parameters }) => ({
      type: "function" as const,
      function: { name, description, parameters },
    })),
    examples: Object.fromEntries(FUNCTIONS.map((f) => [f.name, f.example])),
  };
}
