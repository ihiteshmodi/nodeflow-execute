"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { X } from "lucide-react";
import { PomodoroWidget } from "@/modules/pomodoro/timer/pomodoro-widget";
import type { DashboardFilter } from "@/modules/tasks/dashboard/dashboard-presenter";
import { useApp, useAppView, useStore } from "@/shared/composition/app-provider";
import { presentStatus } from "./status-presenter";
import { HistoryButtons } from "./history-buttons";

const TABS = [
  { href: "/", label: "Dashboard" },
  { href: "/backlog", label: "Backlog" },
  { href: "/analytics", label: "Analytics" },
  { href: "/settings", label: "Settings" },
] as const;

const PILL_LABEL = { waiting: "Waiting", blocked: "Blocked", untouched: "Untouched" };
const PILL = { waiting: "border-wait/50 text-wait", blocked: "border-alert/50 text-alert", untouched: "border-wait/50 text-wait" };

export function TopBar() {
  const pathname = usePathname();
  const router = useRouter();
  const { ui, app, timer } = useApp();
  const { filter } = useStore(ui.store);
  const { state, ready, today, error } = useAppView();
  const { logError, unsaved } = useStore(timer.store);
  const pills = ready ? presentStatus(state, today) : { waiting: 0, blocked: 0, untouched: 0 };

  // Pressing the active pill shows everything again.
  const show = (wanted: DashboardFilter) => {
    ui.setFilter(filter === wanted && pathname === "/" ? "all" : wanted);
    if (pathname !== "/") router.push("/");
  };

  return (
    <header className="fixed inset-x-0 top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-line bg-bg px-3 xl:gap-4 xl:px-5">
      <div className="flex items-center gap-2 xl:gap-5">
        <span className="hidden text-sm font-bold tracking-widest whitespace-nowrap 2xl:inline">NODEFLOW EXECUTE</span>
        <span className="text-sm font-bold tracking-widest 2xl:hidden" title="NodeFlow Execute">
          NFE
        </span>
        <nav className="flex text-xs xl:gap-1 xl:text-sm">
          {TABS.map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              className={`rounded-lg px-1.5 py-1.5 xl:px-2.5 ${pathname === tab.href ? "bg-surface text-ink" : "text-muted hover:text-ink"}`}
            >
              {tab.label}
            </Link>
          ))}
        </nav>
      </div>

      <PomodoroWidget />

      <div className="flex items-center gap-1 xl:gap-2">
        <HistoryButtons />
        {(["waiting", "blocked", "untouched"] as const).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            className={`pill cursor-pointer ${PILL[key]} ${filter === key ? "bg-white/10" : ""}`}
            onClick={() => show(key)}
          >
            {pills[key]} {PILL_LABEL[key]}
          </button>
        ))}
      </div>

      {(error || logError || unsaved.length > 0) && (
        <div role="alert" className="card absolute top-full right-5 mt-2 flex items-center gap-3 border-alert/60 px-4 py-2 text-sm">
          <span>
            {error ?? `${logError ?? "Could not write to the Obsidian vault"} (${unsaved.length} session not saved)`}
          </span>
          {!error && (
            <button type="button" className="btn-ghost" onClick={() => void timer.retryUnsaved()}>
              Retry
            </button>
          )}
          {error && (
            <>
              <button type="button" className="btn-ghost" onClick={() => void app.load()}>
                Reload
              </button>
              <button type="button" className="btn-icon" aria-label="Dismiss" onClick={app.clearError}>
                <X size={14} />
              </button>
            </>
          )}
        </div>
      )}
    </header>
  );
}
