"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { X } from "lucide-react";
import { PomodoroWidget } from "@/modules/pomodoro/timer/pomodoro-widget";
import { useApp, useAppView, useStore } from "@/shared/composition/app-provider";
import { presentStatus } from "./status-presenter";

const TABS = [
  { href: "/", label: "Dashboard" },
  { href: "/pipelines", label: "Pipelines" },
  { href: "/analytics", label: "Analytics" },
  { href: "/settings", label: "Settings" },
] as const;

export function TopBar() {
  const pathname = usePathname();
  const router = useRouter();
  const { ui, app, timer } = useApp();
  const { readyOnly } = useStore(ui.store);
  const { state, ready, today, error } = useAppView();
  const { logError, unsaved } = useStore(timer.store);
  const pills = ready ? presentStatus(state, today) : { ready: 0, waiting: 0, delayed: 0, quick: 0 };

  // From another page the filter is switched on; on the dashboard the pill toggles it.
  const showReady = () => {
    ui.setReadyOnly(pathname === "/" ? !readyOnly : true);
    if (pathname !== "/") router.push("/");
  };
  const showDelayed = () => {
    ui.requestAttention(true);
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
        <button
          type="button"
          aria-pressed={readyOnly}
          className={`pill cursor-pointer border-done/50 text-done ${readyOnly ? "bg-done/15" : ""}`}
          onClick={showReady}
        >
          {pills.ready} Ready
        </button>
        <button type="button" className="pill cursor-pointer border-ready/50 text-ready" onClick={() => ui.openReview("queue")}>
          {pills.waiting} Waiting<span className="hidden xl:inline">on Agent</span>
        </button>
        <button type="button" className="pill cursor-pointer border-wait/50 text-wait" onClick={showDelayed}>
          {pills.delayed} Delayed
        </button>
        <button type="button" className="pill cursor-pointer border-wait/50 text-wait" onClick={() => ui.setQuickOpen(true)}>
          ⚡ {pills.quick}<span className="hidden xl:inline">Quick</span>
        </button>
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
