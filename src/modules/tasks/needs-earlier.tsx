"use client";

import { useApp, useStore } from "@/shared/composition/app-provider";

// Whether the step about to be added waits for the ones before it. It stays as last set.
export function NeedsEarlier() {
  const { ui } = useApp();
  const { needsEarlier } = useStore(ui.store);

  return (
    <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-line px-3 py-2 text-left text-sm">
      <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-done" checked={needsEarlier} onChange={(e) => ui.setNeedsEarlier(e.target.checked)} />
      <span className="min-w-0">
        Needs earlier steps done
        <span className="block text-xs text-muted">{needsEarlier ? "Locked until the steps before it are done" : "Not locked: do it at any time"}</span>
      </span>
    </label>
  );
}
