"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";

export function Modal({
  label,
  wide = false,
  expanded = false,
  page,
  top = 0,
  onScrolled,
  onClose,
  children,
}: {
  label: string;
  wide?: boolean; // room for two columns
  expanded?: boolean; // fills the screen
  page?: string; // what is showing; when it changes, the window moves to `top`
  top?: number;
  onScrolled?: (top: number) => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);

  useEffect(() => {
    close.current = onClose;
  }, [onClose]);

  useLayoutEffect(() => {
    if (panel.current && page !== undefined) panel.current.scrollTop = top;
  }, [page, top]);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    if (!panel.current?.contains(document.activeElement)) panel.current?.focus();
    // A box inside that uses Escape itself marks the key as taken.
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && !event.defaultPrevented && close.current();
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
        onScroll={onScrolled && ((event) => onScrolled(event.currentTarget.scrollTop))}
        className={`w-full overflow-x-hidden overflow-y-auto rounded-xl border border-line bg-surface p-5 outline-none ${
          expanded ? "h-full max-w-none" : wide ? "h-[92vh] max-w-[60rem]" : "max-h-full max-w-lg"
        }`}
      >
        {children}
      </div>
    </div>
  );
}
