import { readyTargets } from "@/modules/pomodoro/timer/targets";
import type { AppState } from "@/modules/state/app-state";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function presentAttention(state: AppState, today: string, dismissed: ReadonlySet<string>) {
  const targets = readyTargets(state, today);
  return state.pipelines
    .filter((p) => !p.icebox && p.delayCount >= 1)
    .sort((a, b) => b.delayCount - a.delayCount)
    .map((pipeline) => {
      const days = pipeline.delayCount;
      const initiated = pipeline.nodes.find((n) => n.state === "initiated");
      // Includes the count, so a dismissed callout returns after the next delay.
      const calloutKey = `${pipeline.id}:${days}`;
      return {
        id: pipeline.id,
        title: pipeline.title,
        level: days >= 5 ? ("red" as const) : days >= 3 ? ("amber" as const) : ("normal" as const),
        badge: `Delayed ${plural(days, "day")} straight`,
        detail: `Last deferred: ${pipeline.lastDeferredDate} · ${plural(days, "consecutive delay")}`,
        kickOff: targets.find((t) => t.key.startsWith(`${pipeline.id}:`)) ?? null,
        review: initiated ? { pipelineId: pipeline.id, stepId: initiated.id } : null,
        callout: days >= 3 && !dismissed.has(calloutKey),
        calloutKey,
        calloutText: `Delayed for ${days} days straight! This task needs attention.`,
      };
    });
}

export type AttentionItem = ReturnType<typeof presentAttention>[number];
