"use client";

import { DashboardView } from "@/modules/tasks/dashboard/dashboard-view";
import { useAppView } from "@/shared/composition/app-provider";

export default function Dashboard() {
  const { ready, status } = useAppView();
  if (!ready) {
    return <p className="p-6 text-sm text-muted">{status === "failed" ? "Could not load your data." : "Loading…"}</p>;
  }
  return <DashboardView />;
}
