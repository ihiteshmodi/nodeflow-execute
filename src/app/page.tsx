"use client";

import { AttentionTray } from "@/modules/execution/needs-attention/attention-tray";
import { PipelineBoard } from "@/modules/execution/pipeline-board/pipeline-board";
import { RoutinesSection } from "@/modules/execution/routines-today/routines-section";
import { useAppView } from "@/shared/composition/app-provider";

export default function Dashboard() {
  const { ready, status } = useAppView();
  if (!ready) {
    return <p className="p-6 text-sm text-muted">{status === "failed" ? "Could not load your data." : "Loading…"}</p>;
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 p-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]">
      <PipelineBoard />
      <aside className="space-y-6">
        <RoutinesSection />
        <AttentionTray />
      </aside>
    </div>
  );
}
