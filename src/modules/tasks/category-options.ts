import type { Task } from "@/modules/tasks/domain/task";

// A step that came from somewhere else can still carry a category no task has.
export const allCategories = (tasks: Task[]) => [...new Set(tasks.flatMap((t) => [t.category, ...t.steps.flatMap((s) => s.category ?? [])]))].sort();

// What the category dropdown lists for what has been typed, and the new name it can add.
export function categoryOptions(categories: string[], typed: string): { matches: string[]; add: string | null } {
  const name = typed.trim();
  const wanted = name.toLowerCase();
  const exact = (category: string) => Number(category.toLowerCase() === wanted);
  const matches = categories.filter((c) => c.toLowerCase().includes(wanted)).sort((a, b) => exact(b) - exact(a));
  return { matches, add: name && !categories.some(exact) ? name : null };
}

export function firstChoice(categories: string[], typed: string): string | null {
  if (!typed.trim()) return null;
  const { matches, add } = categoryOptions(categories, typed);
  return matches[0] ?? add;
}
