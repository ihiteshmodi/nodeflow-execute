import type { NodeView } from "@/modules/tasks/dashboard/dashboard-presenter";
import { isClosed } from "@/modules/tasks/domain/task";

export type Clarity = "clear" | "faint" | "blurred";

// How something looks, and whether it can be clicked, at each clarity.
export const veil = (clarity: Clarity) => ({
  className: clarity === "clear" ? "" : clarity === "faint" ? "veil-faint" : "veil-blurred",
  inert: clarity !== "clear",
});

// Blur keeps every task and veils the rest; filter leaves only the ticked ones on the board.
export type FocusKind = "blur" | "filter";

export const shownBoxes = <T extends { id: string }>(boxes: T[], focus: string[] | null, kind: FocusKind) =>
  focus !== null && kind === "filter" ? boxes.filter((box) => covers(focus, box.id)) : boxes;

// Nothing ticked means every task.
export const covers = (ticked: string[], taskId: string) => !ticked.length || ticked.includes(taskId);

// A ticked task may have left the board since. It stays ticked, but does not narrow the focus.
export const tickedOnBoard = (ticked: string[], board: { id: string }[]) => ticked.filter((id) => board.some((task) => task.id === id));

const stuck = (node: NodeView) => node.state === "waiting" || node.state === "blocked";
const holds = (node: NodeView) => Boolean(node.subtask && (node.subtask.waiting || node.subtask.blocked));

// Live cards (stuck ones, and the ones to do now) stay clear; the place after them is faint.
export function cardClarity(places: NodeView[][]): Record<string, Clarity> {
  const doNow = places.findIndex((place) => place.some((n) => n.state === "ready"));
  const live = (node: NodeView, place: number) => stuck(node) || holds(node) || (node.state === "ready" && place === doNow);
  const lastLive = places.reduce((found, place, i) => (place.some((n) => live(n, i)) ? i : found), -1);
  const current = doNow === -1 ? lastLive : doNow;
  const next = places.findIndex((place, i) => i > current && place.some((n) => !isClosed(n.state) && !live(n, i)));
  return Object.fromEntries(
    places.flatMap((place, i) =>
      place.map((n) => [n.stepId, live(n, i) ? "clear" : i === next && !isClosed(n.state) ? "faint" : "blurred"]),
    ),
  );
}
