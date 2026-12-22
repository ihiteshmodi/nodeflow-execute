import { nextDueOn, type Recurrence } from "@/modules/execution/recurrence/recurrence";
import { addDays, daysBetween, weekdayOf } from "@/shared/calendar/calendar-day";
import type { Task } from "./task";

export const STALE_AFTER_DAYS = 3;

const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

// Reads a trailing date word ("Fri", "tomorrow", "today") from a new task's name.
export function parseTitle(text: string, today: string): { title: string; scheduledFor: string | null } {
  const trimmed = text.trim();
  const match = trimmed.match(/^(.*?)\s+(today|tomorrow|sun|mon|tue|wed|thu|fri|sat)$/i);
  if (!match) return { title: trimmed, scheduledFor: null };

  const word = match[2].toLowerCase();
  const title = match[1].trim();
  if (word === "today") return { title, scheduledFor: today };
  if (word === "tomorrow") return { title, scheduledFor: addDays(today, 1) };
  // Today counts if it is that weekday.
  return { title, scheduledFor: addDays(today, (WEEKDAYS.indexOf(word) - weekdayOf(today) + 7) % 7) };
}

export function schedule(chosen: string | null, requested: Recurrence | null, today: string) {
  // "Every other day" counts from the day the user chose, not from the day it was typed.
  const repeat = requested?.kind === "every_other_day" ? { ...requested, anchor: chosen ?? today } : requested;
  return { repeat, scheduledFor: repeat ? nextDueOn(repeat, chosen ?? today) : chosen };
}

export const isDue = (task: Task, today: string) =>
  !task.pickedOn && !task.doneOn && task.scheduledFor !== null && task.scheduledFor <= today;

export function daysUntouched(task: Task, today: string): number {
  return task.pickedOn && !task.doneOn ? daysBetween(task.lastTouchedOn, today) : 0;
}

export const finishedToday = (task: Task, today: string) => task.doneOn === today || task.clearedOn === today;
