import type { RoutineNode } from "@/modules/state/app-state";
import { unblockedIds } from "@/shared/graph/unblocked";

export interface ChainStep {
  id: string;
  title: string;
  dependsOn: string[];
  state: "locked" | "ready" | "done";
}

// Ticks count for one day. "locked" only shows that something before it is not ticked yet.
export function chainGraph(nodes: RoutineNode[], today: string): ChainStep[] {
  const clear = unblockedIds(nodes, (n) => n.doneOn === today);
  return nodes.map(({ id, title, dependsOn, doneOn }) => ({
    id,
    title,
    dependsOn,
    state: doneOn === today ? "done" : clear.has(id) ? "ready" : "locked",
  }));
}
