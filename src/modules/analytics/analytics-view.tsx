"use client";

import { useState, type ReactNode } from "react";
import type { presentAnalytics } from "./analytics-presenter";

type Report = ReturnType<typeof presentAnalytics>;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card space-y-3 p-4" aria-label={title}>
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  );
}

const Empty = ({ children }: { children: ReactNode }) => <p className="text-sm text-muted">{children}</p>;

function Table({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <table className="w-full text-sm tabular-nums">
      <thead className="text-left text-muted">
        <tr>
          {head.map((h) => (
            <th key={h} className="py-1 font-normal">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={String(row[0])} className="border-t border-line">
            {row.map((cell, i) => (
              <td key={i} className="py-1">
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function AnalyticsView({ report }: { report: Report }) {
  const [period, setPeriod] = useState<"days" | "weeks">("days");
  const [span, setSpan] = useState<7 | 30>(7);
  const { finished, untouched, focus, waiting, routines } = report;
  const rows = [...focus[period]].reverse().filter((r) => r.sessions > 0);
  const finishedRows = [...finished[period]].reverse().filter((r) => r.steps + r.tasks > 0);

  const toggle = (on: boolean) => `pill cursor-pointer ${on ? "border-ready bg-ready/20" : "border-line text-muted"}`;
  const periodToggle = (
    <div className="flex gap-2">
      <button type="button" aria-pressed={period === "days"} className={toggle(period === "days")} onClick={() => setPeriod("days")}>
        Per day
      </button>
      <button type="button" aria-pressed={period === "weeks"} className={toggle(period === "weeks")} onClick={() => setPeriod("weeks")}>
        Per week
      </button>
    </div>
  );

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Section title="Finished">
        {periodToggle}
        {finishedRows.length === 0 ? (
          <Empty>Nothing finished yet.</Empty>
        ) : (
          <Table head={["When", "Steps", "Tasks"]} rows={finishedRows.map((r) => [r.label, r.steps, r.tasks])} />
        )}
      </Section>

      <Section title="Untouched work">
        {untouched.length === 0 ? (
          <Empty>Everything picked up was touched today.</Empty>
        ) : (
          <Table head={["Task", "Days untouched"]} rows={untouched.map((t) => [t.title, t.days])} />
        )}
      </Section>

      <Section title="Pomodoro log">
        {periodToggle}
        {rows.length === 0 ? <Empty>No sessions in this period.</Empty> : <Table head={["When", "Sessions", "Minutes"]} rows={rows.map((r) => [r.label, r.sessions, r.minutes])} />}
        {focus.groups.length > 0 && (
          <div className="space-y-1">
            <h3 className="text-sm text-muted">By task and step (all time)</h3>
            {focus.groups.map((group) => (
              <details key={group.name} className="rounded-lg border border-line px-3 py-1.5 text-sm">
                <summary className="cursor-pointer tabular-nums">
                  {group.name}: {group.minutes} min in {group.sessions} sessions
                </summary>
                <Table head={["Step", "Sessions", "Minutes"]} rows={group.steps.map((s) => [s.name, s.sessions, s.minutes])} />
              </details>
            ))}
          </div>
        )}
      </Section>

      <Section title="Waiting time">
        {waiting.average ? (
          <p className="text-sm">
            Average time a step waited before it was done: <strong className="tabular-nums">{waiting.average}</strong> across{" "}
            {waiting.finished} {waiting.finished === 1 ? "step" : "steps"}.
          </p>
        ) : (
          <Empty>No waiting steps finished yet.</Empty>
        )}
      </Section>

      <Section title="Routine consistency">
        <div className="flex gap-2">
          {([7, 30] as const).map((days) => (
            <button key={days} type="button" aria-pressed={span === days} className={toggle(span === days)} onClick={() => setSpan(days)}>
              {days} days
            </button>
          ))}
        </div>
        {routines.length === 0 && <Empty>No daily routines yet.</Empty>}
        {routines.map((routine) => (
          <div key={routine.id} className="space-y-1">
            <div className="text-sm">{routine.title}</div>
            <ul className="flex flex-wrap gap-1">
              {routine.days.slice(-span).map((cell) => {
                const label = `${cell.label}: ${cell.done === null ? "not tracked" : `${Math.round(cell.done * 100)}%`}`;
                return (
                  <li key={cell.day} title={label} aria-label={label} className={`h-5 w-5 rounded ${cell.done === null ? "border border-dashed border-line" : "bg-line"}`}>
                    {cell.done !== null && <span className="block h-full rounded bg-done" style={{ opacity: cell.done }} />}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </Section>
    </div>
  );
}
