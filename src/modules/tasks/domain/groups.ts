import type { Task } from "./task";

// The level above categories: what matters now, and what is for when there is time.
export type Group = "focus" | "extra";
export type GroupFilter = Group | "all";

export const GROUP_LABELS: Record<GroupFilter, string> = { focus: "Focus", extra: "Extra Time", all: "All" };

export const categoryGroup = (category: string, extraCategories: string[]): Group =>
  extraCategories.includes(category) ? "extra" : "focus";

// A task follows its category unless it was moved on its own.
export const groupOf = (task: Task, extraCategories: string[]): Group => task.group ?? categoryGroup(task.category, extraCategories);
