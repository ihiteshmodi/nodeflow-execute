"use client";

import { GROUP_LABELS, type GroupFilter } from "@/modules/tasks/domain/groups";
import { useApp, useStore } from "@/shared/composition/app-provider";

const ORDER: GroupFilter[] = ["focus", "extra", "all"];

// Focus, Extra Time or everything; the choice is shared and remembered.
export function GroupSwitch() {
  const { ui } = useApp();
  const { group } = useStore(ui.store);

  return (
    <div className="flex gap-1" role="group" aria-label="Focus or Extra Time">
      {ORDER.map((key) => (
        <button
          key={key}
          type="button"
          aria-pressed={group === key}
          className={`pill cursor-pointer ${group === key ? "border-done bg-done/15 text-done" : "border-line text-muted"}`}
          onClick={() => ui.showGroup(key)}
        >
          {GROUP_LABELS[key]}
        </button>
      ))}
    </div>
  );
}
