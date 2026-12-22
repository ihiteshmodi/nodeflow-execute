"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function Modal({
  label,
  wide = false,
  expanded = false,
  onClose,
  children,
}: {
  label: string;
  wide?: boolean; // room for two columns
  expanded?: boolean; // fills the screen
  onClose: () => void;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);

  useEffect(() => {
    close.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    if (!panel.current?.contains(document.activeElement)) panel.current?.focus();
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close.current();
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus();
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4"
      onPointerDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className={`w-full overflow-x-hidden overflow-y-auto rounded-xl border border-line bg-surface p-5 outline-none ${
          expanded ? "h-full max-w-none" : wide ? "max-h-[88vh] max-w-[960px]" : "max-h-full max-w-lg"
        }`}
      >
        {children}
      </div>
    </div>
  );
}
