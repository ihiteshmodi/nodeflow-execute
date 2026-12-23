"use client";

import { ArrowDown, ArrowUp, ArrowUpDown, GripVertical, Star } from "lucide-react";

export function OrderToggle({ on, label, text, onToggle }: { on: boolean; label: string; text?: string; onToggle: () => void }) {
  return (
    <button type="button" className={on ? "btn-done py-1 text-xs" : text ? "btn-ghost py-1 text-xs" : "btn-icon"} aria-pressed={on} aria-label={label} title="Change order" onClick={onToggle}>
      {on ? (
        "Done"
      ) : (
        <>
          <ArrowUpDown size={text ? 12 : 16} /> {text}
        </>
      )}
    </button>
  );
}

// One short row per item, so the whole list fits in view while it is rearranged.
export function OrderList({
  kind,
  label,
  items,
  onSwap,
  onStar,
}: {
  kind: string; // keeps a row of one list from being dropped on another
  label: string;
  items: { id: string; title: string; note?: string; section?: string; starred?: boolean }[]; // rows only trade places within a section
  onSwap: (id: string, withId: string) => void;
  onStar?: (id: string, starred: boolean) => void; // only lists whose items can be starred have the button
}) {
  const dragType = `application/x-nodeflow-${kind}`;

  return (
    <ol className="space-y-1" aria-label={label}>
      {items.map((item, i) => (
        <li
          key={item.id}
          className="card flex cursor-grab items-center gap-2 px-2 py-1.5 text-sm"
          draggable
          onDragStart={(event) => event.dataTransfer.setData(dragType, item.id)}
          onDragOver={(event) => event.dataTransfer.types.includes(dragType) && event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            const dragged = event.dataTransfer.getData(dragType);
            if (dragged && dragged !== item.id) onSwap(dragged, item.id);
          }}
        >
          <GripVertical size={14} className="shrink-0 text-muted" />
          {onStar && (
            <button
              type="button"
              className={`btn-icon p-1 ${item.starred ? "text-done" : ""}`}
              aria-pressed={item.starred}
              aria-label={`Star ${item.title}`}
              title="Top priority"
              onClick={() => onStar(item.id, !item.starred)}
            >
              <Star size={14} fill={item.starred ? "currentColor" : "none"} />
            </button>
          )}
          <span className="min-w-0 flex-1 break-words">{item.title}</span>
          {item.note && <span className="text-xs text-muted">{item.note}</span>}
          <button type="button" className="btn-icon p-1" aria-label={`Move ${item.title} up`} disabled={i === 0 || items[i - 1].section !== item.section} onClick={() => onSwap(item.id, items[i - 1].id)}>
            <ArrowUp size={14} />
          </button>
          <button
            type="button"
            className="btn-icon p-1"
            aria-label={`Move ${item.title} down`}
            disabled={i === items.length - 1 || items[i + 1].section !== item.section}
            onClick={() => onSwap(item.id, items[i + 1].id)}
          >
            <ArrowDown size={14} />
          </button>
        </li>
      ))}
    </ol>
  );
}
