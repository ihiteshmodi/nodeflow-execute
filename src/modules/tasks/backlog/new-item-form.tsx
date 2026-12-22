"use client";

import { useState } from "react";
import { useApp, useAppView } from "@/shared/composition/app-provider";
import { DayToggles } from "@/shared/ui/day-toggles";
import { Modal } from "@/shared/ui/modal";
import { needsDays, newItem, type NewItemDraft } from "./new-item";
import { REPEAT_OPTIONS, type RepeatOption } from "./repeat-options";

const EMPTY: NewItemDraft = { title: "", category: "", steps: "", when: null, date: "", repeat: "none", days: [], monthDay: 1 };

export function NewItemForm({ categories, onClose }: { categories: string[]; onClose: () => void }) {
  const { app } = useApp();
  const { today } = useAppView();
  const [draft, setDraft] = useState(EMPTY);
  const change = (changes: Partial<NewItemDraft>) => setDraft((current) => ({ ...current, ...changes }));
  const missingDay = needsDays(draft);

  async function add() {
    if (!draft.title.trim() || missingDay) return;
    if (await app.dispatch(newItem(draft, today))) onClose();
  }

  return (
    <Modal label="New task or step" onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void add();
        }}
      >
        <h2 className="font-semibold">New task or step</h2>
        <input autoFocus className="field" placeholder="Name, e.g. Place order Fri" aria-label="Name" value={draft.title} onChange={(e) => change({ title: e.target.value })} />
        <input className="field" placeholder="Category" aria-label="Category" list="new-item-categories" value={draft.category} onChange={(e) => change({ category: e.target.value })} />
        <datalist id="new-item-categories">
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <textarea
          className="field min-h-20"
          aria-label="Steps, one per line"
          placeholder="Steps (optional), one per line. Typing any makes a task."
          value={draft.steps}
          onChange={(e) => change({ steps: e.target.value })}
        />
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ["today", "Today"],
              ["tomorrow", "Tomorrow"],
              ["pick", "Pick date"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={draft.when === key}
              className={`pill cursor-pointer ${draft.when === key ? "border-ready bg-ready/20" : "border-line text-muted"}`}
              onClick={() => change({ when: draft.when === key ? null : key })}
            >
              {label}
            </button>
          ))}
          {draft.when === "pick" && <input type="date" className="field w-auto" aria-label="Date" min={today} value={draft.date} onChange={(e) => change({ date: e.target.value })} />}
          <select className="field w-auto" aria-label="Repeat" value={draft.repeat} onChange={(e) => change({ repeat: e.target.value as RepeatOption })}>
            {REPEAT_OPTIONS.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          {draft.repeat === "monthly" && (
            <label className="flex items-center gap-2 text-sm text-muted">
              Day of month
              <input type="number" min={1} max={31} className="field w-20" value={draft.monthDay} onChange={(e) => change({ monthDay: Number(e.target.value) })} />
            </label>
          )}
        </div>
        {(draft.repeat === "days" || draft.repeat === "weekly") && (
          <DayToggles value={draft.days} onChange={(next) => change({ days: draft.repeat === "weekly" ? next.filter((d) => !draft.days.includes(d)) : next })} />
        )}
        {missingDay && <p className="text-xs text-wait">Choose a day to save this.</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-done" disabled={!draft.title.trim() || missingDay}>
            Add
          </button>
        </div>
      </form>
    </Modal>
  );
}
