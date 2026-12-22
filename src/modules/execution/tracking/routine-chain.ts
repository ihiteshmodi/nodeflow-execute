import { completeStep, startGraph, type Step } from "@/modules/execution/step-graph/step-graph";
import type { RoutineNode } from "@/modules/state/app-state";

// Chain steps are checked off per day. Replays today's checks so unlocks reflect today only.
export function chainGraph(nodes: RoutineNode[], today: string): Step[] {
  let graph = startGraph(nodes.map(({ id, title, dependsOn }) => ({ id, title, dependsOn })));
  let pending = nodes.filter((n) => n.doneOn === today).map((n) => n.id);
  let progressed = true;
  while (pending.length > 0 && progressed) {
    progressed = false;
    for (const id of pending) {
      if (graph.find((s) => s.id === id)?.state === "ready") {
        graph = completeStep(graph, id, today);
        progressed = true;
      }
    }
    pending = pending.filter((id) => graph.find((s) => s.id === id)?.state !== "done");
  }
  return graph;
}
