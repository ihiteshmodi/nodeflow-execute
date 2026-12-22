"use client";

import { useApp, useAppView, useStore } from "@/shared/composition/app-provider";
import { PipelineBuilder } from "@/modules/execution/pipeline-manager/pipeline-builder";
import { RoutineBuilder } from "./routine-builder";

// Both builders open from the dashboard as well as the Pipelines page.
export function Builders() {
  const { ui } = useApp();
  const { builder } = useStore(ui.store);
  const { ready } = useAppView();
  if (!builder || !ready) return null;
  const close = () => ui.openBuilder(null);
  return builder.kind === "pipeline" ? (
    <PipelineBuilder key={builder.id} pipelineId={builder.id} onClose={close} />
  ) : (
    <RoutineBuilder key={builder.id} routineId={builder.id} onClose={close} />
  );
}
