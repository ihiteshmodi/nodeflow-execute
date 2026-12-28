import { isClosed, type StepState } from "@/modules/tasks/domain/task";

export const VISIBLE_PLACES = 4;
const ARROW_JUMP = 2;

// A task box always shows the same number of places; the unused ones are empty.
export const boxSlots = <T>(places: T[]): (T | null)[] => Array.from({ length: VISIBLE_PLACES }, (_, i) => places[i] ?? null);

interface Progress {
  state: StepState;
  doneAt: string | null;
}

export interface HomePlace<T> {
  index: number; // its place in the whole row
  nodes: T[];
  hiddenBefore: number; // finished steps tucked away between the place shown before and this one
}

const isStuck = (node: Progress) => node.state === "waiting" || node.state === "blocked";

// What a box shows until the arrows are used: stuck steps where they are, only the step
// closed last (done or won't do), and the open ones around it, so closed work never crowds out the rest.
export function homeView<T extends Progress>(places: T[][]): { places: HomePlace<T>[]; hiddenAfter: number; partial: boolean } {
  const closed = places.flat().filter((n) => isClosed(n.state));
  const last = closed.reduce<T | null>((latest, n) => (!latest || (n.doneAt ?? "") >= (latest.doneAt ?? "") ? n : latest), null);
  const compact = places
    .map((nodes, index) => ({ index, nodes: nodes.filter((n) => !isClosed(n.state) || n === last) }))
    .filter((place) => place.nodes.length);

  const lastPlace = last ? compact.find((place) => place.nodes.includes(last)) : undefined;
  const stuck = compact.filter((place) => place !== lastPlace && place.nodes.some(isStuck));
  const kept = [...(lastPlace ? [lastPlace] : []), ...stuck].slice(0, VISIBLE_PLACES);
  const from = lastPlace?.index ?? -1;
  const others = compact.filter((place) => !kept.includes(place));
  const nearest = [...others.filter((p) => p.index > from), ...others.filter((p) => p.index < from).reverse()];
  const chosen = [...kept, ...nearest.slice(0, VISIBLE_PLACES - kept.length)].sort((a, b) => a.index - b.index);

  const tucked = (start: number, end: number) =>
    places.slice(start, end).flat().filter((n) => isClosed(n.state) && n !== last).length;
  return {
    places: chosen.map((place, i) => ({ ...place, hiddenBefore: tucked(i ? chosen[i - 1].index + 1 : 0, place.index + 1) })),
    hiddenAfter: tucked((chosen.at(-1)?.index ?? -1) + 1, places.length),
    // Something of the row is not on screen, so the arrows have somewhere to go.
    partial: chosen.flatMap((place) => place.nodes).length < places.flat().length,
  };
}

// Where a step added between two places goes. Null when they are not linked, or the later one is under way.
export function between(left: { stepId: string | null }[], right: { stepId: string | null; state: StepState; dependsOn: string[] }[]) {
  const leftIds = new Set(left.map((n) => n.stepId));
  const followers = right.filter((n) => n.dependsOn.some((d) => leftIds.has(d)));
  if (!followers.length || followers.some((n) => isClosed(n.state) || n.state === "waiting")) return null;
  return {
    after: [...new Set(followers.flatMap((n) => n.dependsOn.filter((d) => leftIds.has(d))))],
    before: followers.map((n) => n.stepId!),
  };
}

interface Card {
  stepId: string;
  state: StepState;
  dependsOn: string[];
}

// What the "+" in front of a place does; `left` is the place before it, if any. Null when nothing may go there.
export function spotBefore(left: Card[] | null, right: Card[]) {
  if (right.some((n) => isClosed(n.state))) return null;
  const rowAfter = left?.at(-1)?.stepId ?? null;
  const leftIds = new Set(left?.map((n) => n.stepId));
  // Linked places get the new step into the chain; otherwise it takes on no lock that was not there already.
  if (right.some((n) => n.dependsOn.some((d) => leftIds.has(d)))) {
    const chain = between(left!, right);
    return chain && { ...chain, rowAfter };
  }
  return { after: right[0].dependsOn, before: [] as string[], rowAfter };
}

// By default the window starts one place before the current one. `requested` is where the arrows left it.
export function placeWindow(count: number, current: number, requested: number | null) {
  const home = Math.max(0, current - 1);
  const last = Math.max(home, count - VISIBLE_PLACES);
  const start = requested === null ? home : Math.min(last, Math.max(0, requested));
  return {
    start,
    end: Math.min(count, start + VISIBLE_PLACES),
    previous: start > 0 ? Math.max(0, start - ARROW_JUMP) : null,
    next: start < last ? Math.min(last, start + ARROW_JUMP) : null,
    away: start !== home,
  };
}
