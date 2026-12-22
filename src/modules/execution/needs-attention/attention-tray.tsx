"use client";

import { useEffect, useRef, useState } from "react";
import { useApp, useAppView, useStore } from "@/shared/composition/app-provider";
import { Popover } from "@/shared/ui/popover";
import { presentAttention, type AttentionItem } from "./attention-presenter";
import { DelayCallout } from "./delay-callout";

const BORDERS = { normal: "", amber: "border-wait border-2", red: "border-alert border-2" };

export function AttentionTray() {
  const { ui } = useApp();
  const { dismissedCallouts, attentionRequested } = useStore(ui.store);
  const { state, today } = useAppView();
  const section = useRef<HTMLElement>(null);
  const items = presentAttention(state, today, dismissedCallouts);
  const pinned = new Set([state.frogSlots.primaryId, ...state.frogSlots.secondaryIds]);

  // Runs when the tray appears, so the pill also works from other pages.
  useEffect(() => {
    if (!attentionRequested) return;
    section.current?.scrollIntoView({ behavior: "smooth" });
    ui.requestAttention(false);
  }, [attentionRequested, ui]);

  return (
    <section ref={section} id="needs-attention" aria-label="Needs Attention" className="scroll-mt-20 space-y-2">
      <h2 className="font-semibold">Needs Attention</h2>
      {items.length === 0 && <p className="text-sm text-muted">Nothing is delayed.</p>}
      {items.map((item) => (
        <div key={item.id} className="space-y-2">
          {/* Pinned pipelines show their callout above the card on the board instead. */}
          {item.callout && !pinned.has(item.id) && <DelayCallout item={item} />}
          <AttentionCard item={item} />
        </div>
      ))}
    </section>
  );
}

function AttentionCard({ item }: { item: AttentionItem }) {
  const { app, ui, timer, chime } = useApp();
  const { today } = useAppView();
  const [rescheduling, setRescheduling] = useState(false);
  const [date, setDate] = useState("");

  const schedule = (scheduledFor: string | null) => {
    setRescheduling(false);
    void app.dispatch({ type: "pipeline.schedule", pipelineId: item.id, scheduledFor });
  };

  return (
    <div className={`card p-3 ${BORDERS[item.level]}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex-1 font-medium">{item.title}</span>
        <span className={`pill ${item.level === "red" ? "border-alert text-alert" : "border-wait/60 text-wait"}`}>{item.badge}</span>
      </div>
      <p className="mt-1 text-xs text-muted">{item.detail}</p>
      <div className="mt-2 flex gap-2">
        <button
          type="button"
          className="btn-done"
          disabled={!item.kickOff && !item.review}
          onClick={() => {
            if (item.kickOff) {
              chime.prime();
              void timer.kickOff(item.kickOff);
            } else if (item.review) ui.openReview(item.review);
          }}
        >
          Kick Off Now
        </button>
        <Popover
          label="Reschedule / Reset"
          buttonClass="btn-ghost"
          buttonContent="Reschedule / Reset"
          open={rescheduling}
          onOpenChange={setRescheduling}
        >
          <div className="space-y-2 p-2">
            <input type="date" className="field" aria-label="New date" min={today} value={date} onChange={(e) => setDate(e.target.value)} />
            <button type="button" className="btn-ghost w-full" disabled={!date} onClick={() => schedule(date)}>
              Reschedule
            </button>
            <button type="button" className="btn-ghost w-full" onClick={() => schedule(null)}>
              Just reset the delay
            </button>
          </div>
        </Popover>
      </div>
    </div>
  );
}
