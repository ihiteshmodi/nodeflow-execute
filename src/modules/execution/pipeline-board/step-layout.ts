import type { Step } from "@/modules/execution/step-graph/step-graph";

export const NODE = { width: 216, height: 148, gapX: 44, gapY: 14 };

export interface Edge {
  from: string;
  to: string;
  solid: boolean;
  path: string;
}

// Columns are dependency depth, rows stack parallel steps. Steps may only depend on earlier ones.
export function layoutSteps(steps: Step[]) {
  const levels = new Map<string, number>();
  const rows: number[] = [];
  const positions: Record<string, { x: number; y: number }> = {};

  for (const step of steps) {
    const level = step.dependsOn.length === 0 ? 0 : 1 + Math.max(...step.dependsOn.map((id) => levels.get(id) ?? 0));
    const row = rows[level] ?? 0;
    levels.set(step.id, level);
    rows[level] = row + 1;
    positions[step.id] = { x: level * (NODE.width + NODE.gapX), y: row * (NODE.height + NODE.gapY) };
  }

  const edges: Edge[] = steps.flatMap((step) =>
    step.dependsOn.map((from) => {
      const a = positions[from];
      const b = positions[step.id];
      const x1 = a.x + NODE.width;
      const y1 = a.y + NODE.height / 2;
      const y2 = b.y + NODE.height / 2;
      const mid = (x1 + b.x) / 2;
      return {
        from,
        to: step.id,
        solid: steps.find((s) => s.id === from)?.state === "done",
        path: `M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${b.x} ${y2}`,
      };
    }),
  );

  const tallest = Math.max(1, ...rows);
  return {
    positions,
    edges,
    width: Math.max(1, rows.length) * (NODE.width + NODE.gapX) - NODE.gapX,
    height: tallest * (NODE.height + NODE.gapY) - NODE.gapY,
  };
}
