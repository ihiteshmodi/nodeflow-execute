"use client";

import { useApp, useAppView, useStore } from "@/shared/composition/app-provider";
import { RoutineBuilder } from "./routine-builder";

// The routine builder opens from the dashboard and from Settings.
export function Builders() {
  const { ui } = useApp();
  const { routineEditor } = useStore(ui.store);
  const { ready } = useAppView();
  if (!routineEditor || !ready) return null;
  return <RoutineBuilder key={routineEditor.id} routineId={routineEditor.id} onClose={() => ui.editRoutine(null)} />;
}
