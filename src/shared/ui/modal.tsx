"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function Modal({
  label,
  side = false,
  onClose,
  children,
}: {
  label: string;
  side?: boolean; // slide-out drawer on the right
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
      className={`fixed inset-0 z-40 flex bg-black/60 ${side ? "justify-end" : "items-center justify-center p-4"}`}
      onPointerDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className={`overflow-y-auto border-line bg-surface p-5 outline-none ${
          side ? "h-full w-full max-w-md border-l" : "max-h-full w-full max-w-lg rounded-xl border"
        }`}
      >
        {children}
      </div>
    </div>
  );
}
