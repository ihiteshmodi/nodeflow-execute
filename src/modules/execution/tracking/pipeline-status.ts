import type { Pipeline } from "@/modules/state/app-state";
import type { Candidate } from "./frog-slots";

export function pipelineStatus(p: Pipeline): Candidate["status"] {
  if (p.nodes.length > 0 && p.nodes.every((n) => n.state === "done")) return "done";
  if (p.nodes.some((n) => n.state === "initiated")) return "initiated";
  if (p.nodes.some((n) => n.state === "ready")) return "ready";
  return "locked";
}
