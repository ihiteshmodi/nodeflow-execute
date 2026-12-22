"use client";

import { useEffect, useRef, type ReactNode } from "react";

// A button that opens a small panel and closes it on outside click or Escape.
export function Popover({
  label,
  buttonClass,
  buttonContent,
  align = "left",
  open,
  onOpenChange,
  children,
}: {
  label: string;
  buttonClass: string;
  buttonContent: ReactNode;
  align?: "left" | "right";
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) onOpenChange(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // Only the panel closes, not a window it sits in.
      event.stopPropagation();
      onOpenChange(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open, onOpenChange]);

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
      {open && <div className={`popover mt-2 ${align === "right" ? "right-0" : "left-0"}`}>{children}</div>}
    </div>
  );
}
