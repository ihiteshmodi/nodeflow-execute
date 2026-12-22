"use client";

import { Minus, Plus } from "lucide-react";
import { useApp, useStore } from "@/shared/composition/app-provider";
import { ZOOM } from "@/shared/client/ui-store";

export function SizeButtons() {
  const { ui } = useApp();
  const { zoom } = useStore(ui.store);

  return (
    <div className="flex">
      <button type="button" className="btn-icon" aria-label="Smaller" title={`Smaller (now ${zoom}%)`} disabled={zoom <= ZOOM.min} onClick={() => ui.resize(-1)}>
        <Minus size={16} />
      </button>
      <button type="button" className="btn-icon" aria-label="Bigger" title={`Bigger (now ${zoom}%)`} disabled={zoom >= ZOOM.max} onClick={() => ui.resize(1)}>
        <Plus size={16} />
      </button>
    </div>
  );
}
