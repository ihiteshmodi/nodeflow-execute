"use client";

import { useEffect, useState } from "react";
import { presentAnalytics } from "@/modules/analytics/analytics-presenter";
import { AnalyticsView } from "@/modules/analytics/analytics-view";
import type { LoggedSession } from "@/modules/pomodoro/log-session/pomodoro-log-line";
import { useApp, useAppView } from "@/shared/composition/app-provider";

export default function AnalyticsPage() {
  const { loadSessions } = useApp();
  const { state, ready, status, today, routineDay } = useAppView();
  const [sessions, setSessions] = useState<LoggedSession[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    loadSessions().then(setSessions, (error: Error) => setProblem(error.message));
  }, [loadSessions]);

  if (!ready || (!sessions && !problem)) {
    return <p className="p-6 text-sm text-muted">{status === "failed" ? "Could not load your data." : "Loading…"}</p>;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-5">
      <h1 className="text-lg font-semibold">Analytics</h1>
      {problem && (
        <p role="alert" className="text-sm text-alert">
          {problem}. The focus figures below are empty.
        </p>
      )}
      <AnalyticsView report={presentAnalytics(state, sessions ?? [], today, routineDay)} />
    </div>
  );
}
