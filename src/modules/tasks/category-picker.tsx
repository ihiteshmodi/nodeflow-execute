"use client";

import { Check, ChevronDown, Plus } from "lucide-react";
import { useState } from "react";
import { Popover } from "@/shared/ui/popover";
import { categoryOptions, firstChoice } from "./category-options";

// Every category to pick from, and a box that searches them or names a new one.
export function CategoryPicker({
  value,
  categories,
  className,
  onPick,
}: {
  value: string;
  categories: string[];
  className: string;
  onPick: (category: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const { matches, add } = categoryOptions(categories, typed);

  const show = (next: boolean) => {
    setTyped("");
    setOpen(next);
  };
  const pick = (category: string) => {
    show(false);
    onPick(category);
  };

  return (
    <Popover
      label={value ? `Category: ${value}` : "Category"}
      buttonClass={`field flex cursor-pointer items-center justify-between gap-2 text-left ${className}`}
      buttonContent={
        <>
          <span className={`min-w-0 truncate ${value ? "" : "text-muted"}`}>{value || "Category"}</span>
          <ChevronDown size={14} className="shrink-0 text-muted" />
        </>
      }
      inFlow
      open={open}
      onOpenChange={show}
    >
      <input
        autoFocus
        className="field mb-1"
        aria-label="Search or add a category"
        placeholder="Search or type a new one"
        autoComplete="off"
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
          e.preventDefault();
          const choice = firstChoice(categories, typed);
          if (choice) pick(choice);
        }}
      />
      <ul aria-label="Categories">
        {matches.map((category) => (
          <li key={category}>
            <button type="button" aria-pressed={category === value} className="popover-item flex-row items-center justify-between gap-2" onClick={() => pick(category)}>
              <span className="min-w-0 break-words">{category}</span>
              {category === value && <Check size={14} className="shrink-0 text-done" />}
            </button>
          </li>
        ))}
      </ul>
      {add && (
        <button type="button" className="popover-item flex-row items-center gap-2 border-t border-line break-words text-done" onClick={() => pick(add)}>
          <Plus size={14} className="shrink-0" /> Add &ldquo;{add}&rdquo;
        </button>
      )}
    </Popover>
  );
}
