"use client";

import { Redo2, Undo2 } from "lucide-react";
import { useEffect } from "react";
import { useApp, useAppView } from "@/shared/composition/app-provider";
import { historyShortcut } from "./history-shortcut";

const isTextBox = (element: EventTarget | null) =>
  element instanceof HTMLElement &&
  (element.isContentEditable || element.matches("textarea, input:not([type=checkbox], [type=radio], [type=button], [type=submit])"));

export function HistoryButtons() {
  const { app } = useApp();
  const { state, ready } = useAppView();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const wanted = historyShortcut({ ...pick(event), typing: isTextBox(event.target) });
      if (!wanted) return;
      event.preventDefault();
      if (app.store.get().state[wanted].length) void app.dispatch({ type: wanted });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [app]);

  return (
    <div className="flex">
      {(
        [
          ["undo", "Undo", Undo2, "⌘Z"],
          ["redo", "Redo", Redo2, "⇧⌘Z"],
        ] as const
      ).map(([type, name, Icon, keys]) => {
        const next = ready ? state[type].at(-1) : undefined;
        return (
          <button
            key={type}
            type="button"
            className="btn-icon"
            aria-label={name}
            title={next ? `${name}: ${next.label} (${keys})` : `Nothing to ${type}`}
            disabled={!next}
            onClick={() => void app.dispatch({ type })}
          >
            <Icon size={16} />
          </button>
        );
      })}
    </div>
  );
}

const pick = ({ key, metaKey, ctrlKey, shiftKey, altKey }: KeyboardEvent) => ({ key, metaKey, ctrlKey, shiftKey, altKey });
