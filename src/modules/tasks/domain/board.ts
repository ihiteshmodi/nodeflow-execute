import type { Task } from "./task";

export const onBoard = (task: Task) => task.pickedOn !== null && !task.doneOn;

// The boxes in the order shown. Ones saved before they had a place keep the old order: starred, then oldest.
export const boardOrder = (tasks: Task[]) =>
  tasks
    .filter(onBoard)
    .sort((a, b) => (a.rank ?? -1) - (b.rank ?? -1) || Number(b.starred) - Number(a.starred) || a.pickedOn!.localeCompare(b.pickedOn!));

// Gives each listed task its place.
export const arrange = (tasks: Task[], ids: string[]) =>
  tasks.map((task) => {
    const rank = ids.indexOf(task.id);
    return rank < 0 || task.rank === rank ? task : { ...task, rank };
  });
