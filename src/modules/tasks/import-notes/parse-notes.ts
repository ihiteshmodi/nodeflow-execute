import type { ImportedTask } from "@/modules/tasks/domain/task-actions";

const CHECKBOX = /^(\s*)[-*] \[([ xX])\]\s+(.*)$/;

export function categoryOf(fileName: string): string {
  return fileName
    .replace(/\.md$/i, "")
    .replace(/^\d+[_ -]*/, "")
    .replaceAll("_", " ")
    .replace(/^Today /, "");
}

// Markdown marks are removed; underscores stay because web addresses contain them.
const plain = (text: string) =>
  text
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\*+|`/g, "")
    .trim();

const linksIn = (text: string) => [
  ...new Set((text.match(/https?:\/\/[^\s)`*<>"]+/g) ?? []).map((url) => url.replace(/[.,;:!]+$/, ""))),
];

// A bare web address makes a poor name; the full link is kept alongside.
const shortAddress = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/?([?#].*)?$/, "");

// "**Topic:** what to do" gives the title and the details; a line without bold text is all title.
function item(text: string) {
  const bold = text.match(/^\*\*(.+?)\*\*(.*)$/);
  const name = plain(bold ? bold[1] : text).replace(/:$/, "");
  const links = linksIn(text);
  const title = name === links[0] ? shortAddress(name) : name;
  const rest = plain(bold ? bold[2] : "").replace(/^[:—-]\s*/, "");
  return { title, links, details: links.includes(rest) ? "" : rest };
}

export function parseNotes(fileName: string, content: string): ImportedTask[] {
  const category = categoryOf(fileName);
  const tasks: ImportedTask[] = [];
  let section: string | undefined;
  let task: ImportedTask | null = null;
  let last: { details: string; links: string[] } | null = null; // receives the lines indented under it
  let skipBelow: number | null = null; // indent of a ticked item whose contents are ignored

  for (const line of content.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const indent = line.length - line.trimStart().length;
    if (skipBelow !== null && indent > skipBelow) continue;
    skipBelow = null;

    const box = line.match(CHECKBOX);
    if (box) {
      const [, , mark, text] = box;
      if (mark !== " ") {
        skipBelow = indent;
        if (indent === 0) task = last = null;
        continue;
      }
      if (indent === 0) {
        task = { ...item(text), category, section, steps: [], source: `${fileName}|${text.trim()}` };
        tasks.push(task);
        last = task;
      } else if (task) {
        const step = item(text);
        task.steps.push(step);
        last = step;
      }
    } else if (indent > 0 && last) {
      const extra = plain(line.trim().replace(/^([-*>]\s+)+/, ""));
      last.details = last.details ? `${last.details}\n${extra}` : extra;
      last.links = [...new Set([...last.links, ...linksIn(line)])];
    } else {
      task = last = null;
      const heading = line.match(/^#{1,6}\s+(.*)$/);
      if (heading) section = plain(heading[1]);
    }
  }
  return tasks;
}
