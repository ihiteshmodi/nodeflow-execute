"use client";

import { BacklogView } from "@/modules/tasks/backlog/backlog-view";
import { useAppView } from "@/shared/composition/app-provider";

export default function BacklogPage() {
  const { ready, status } = useAppView();
  if (!ready) {
    return <p className="p-6 text-sm text-muted">{status === "failed" ? "Could not load your data." : "Loading…"}</p>;
  }
  return <BacklogView />;
}
