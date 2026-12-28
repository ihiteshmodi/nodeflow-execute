"use client";

import { useEffect, useRef, type ReactNode } from "react";

// A button that opens a small panel and closes it on outside click or Escape.
export function Popover({
  label,
  buttonClass,
  buttonContent,
  align = "left",
  inFlow = false,
  panelClass = "",
  open,
  onOpenChange,
  children,
}: {
  label: string;
  buttonClass: string;
  buttonContent: ReactNode;
  align?: "left" | "right";
  inFlow?: boolean; // opens in the page instead of floating, for places that would cut it off
  panelClass?: string; // sizes a floating panel
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) onOpenChange(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // Only the panel closes, not a window it sits in.
      event.stopPropagation();
      onOpenChange(false);
    };
    // Closing a panel in the page moves what is below it, so that waits until the click has landed.
    const outside = inFlow ? "click" : "pointerdown";
    document.addEventListener(outside, onPointer);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener(outside, onPointer);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open, onOpenChange, inFlow]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        className={buttonClass}
        aria-label={label}
        title={label}
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
      >
        {buttonContent}
      </button>
      {open && (
        <div className={inFlow ? "mt-1 max-h-60 overflow-y-auto rounded-xl border border-line bg-surface p-1" : `popover mt-2 ${align === "right" ? "right-0" : "left-0"} ${panelClass}`}>{children}</div>
      )}
    </div>
  );
}
