"use client";

import { useLayoutEffect, useRef, type TextareaHTMLAttributes } from "react";

// A text box as tall as what is in it, so long text wraps and nothing scrolls sideways.
export function GrowingText({ className = "", ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const box = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${element.scrollHeight + element.offsetHeight - element.clientHeight}px`;
  });

  return <textarea ref={box} rows={1} className={`min-w-0 resize-none overflow-hidden break-words ${className}`} {...props} />;
}
