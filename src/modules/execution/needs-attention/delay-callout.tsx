"use client";

import { X } from "lucide-react";
import { useApp } from "@/shared/composition/app-provider";
import type { AttentionItem } from "./attention-presenter";

export function DelayCallout({ item }: { item: AttentionItem }) {
  const { ui, timer, chime } = useApp();
  return (
    <div role="status" className="flex flex-wrap items-center gap-2 rounded-lg border border-wait/60 bg-wait/10 px-3 py-2 text-sm text-wait">
      <span className="flex-1">{item.calloutText}</span>
      {item.kickOff && (
        <button
          type="button"
          className="btn-done"
          onClick={() => {
            chime.prime();
            void timer.kickOff(item.kickOff!);
          }}
        >
          Kick Off Now
        </button>
      )}
      <button type="button" className="btn-icon" aria-label="Dismiss" onClick={() => ui.dismissCallout(item.calloutKey)}>
        <X size={14} />
      </button>
    </div>
  );
}
