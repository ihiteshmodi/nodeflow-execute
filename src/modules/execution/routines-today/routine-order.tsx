"use client";

import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { useApp } from "@/shared/composition/app-provider";
import type { presentRoutines } from "./routines-presenter";

const DRAG_TYPE = "application/x-nodeflow-routine";

// One short row per routine, so the whole list fits in view while it is rearranged.
export function RoutineOrder({ routines }: { routines: ReturnType<typeof presentRoutines>["all"] }) {
  const { app } = useApp();
  const swap = (routineId: string, withId: string) => void app.dispatch({ type: "routine.swap", routineId, withId });

  return (
    <ol className="space-y-1" aria-label="Routine order">
      {routines.map((routine, i) => (
        <li
          key={routine.id}
          className="card flex cursor-grab items-center gap-2 px-2 py-1.5 text-sm"
          draggable
          onDragStart={(event) => event.dataTransfer.setData(DRAG_TYPE, routine.id)}
          onDragOver={(event) => event.dataTransfer.types.includes(DRAG_TYPE) && event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            const dragged = event.dataTransfer.getData(DRAG_TYPE);
            if (dragged !== routine.id) swap(dragged, routine.id);
          }}
        >
          <GripVertical size={14} className="shrink-0 text-muted" />
          <span className="min-w-0 flex-1 break-words">{routine.title}</span>
          {!routine.due && <span className="text-xs text-muted">not today</span>}
          <button
            type="button"
            className="btn-icon p-1"
            aria-label={`Move ${routine.title} up`}
            disabled={i === 0}
            onClick={() => swap(routine.id, routines[i - 1].id)}
          >
            <ArrowUp size={14} />
          </button>
          <button
            type="button"
            className="btn-icon p-1"
            aria-label={`Move ${routine.title} down`}
            disabled={i === routines.length - 1}
            onClick={() => swap(routine.id, routines[i + 1].id)}
          >
            <ArrowDown size={14} />
          </button>
        </li>
      ))}
    </ol>
  );
}
