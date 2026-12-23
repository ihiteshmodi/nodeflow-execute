"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { NeedsEarlier } from "@/modules/tasks/needs-earlier";
import { useApp } from "@/shared/composition/app-provider";
import type { WindowView } from "./window-presenter";

export function Links({ links, onSave }: { links: string[]; onSave: (links: string[]) => Promise<boolean> }) {
  const [url, setUrl] = useState("");

  return (
    <section className="min-w-0 space-y-2" aria-label="Links">
      <h3 className="text-sm font-semibold">Links</h3>
      {links.length > 0 && (
        <ul className="flex min-w-0 flex-wrap gap-2">
          {links.map((link) => (
            <li key={link} className="pill max-w-full min-w-0 border-line">
              <a href={link} target="_blank" rel="noreferrer" title={link} className="max-w-72 truncate break-all text-ready hover:underline">
                {link.replace(/^https?:\/\/(www\.)?/i, "")}
              </a>
              <button type="button" className="shrink-0 cursor-pointer text-muted hover:text-ink" aria-label={`Remove the link ${link}`} onClick={() => void onSave(links.filter((l) => l !== link))}>
                <X size={12} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="flex min-w-0 gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const added = url.trim();
          if (added) void onSave([...links.filter((l) => l !== added), added]).then((ok) => ok && setUrl(""));
        }}
      >
        <input className="field min-w-0 flex-1 py-1.5 text-xs" aria-label="Add link" placeholder="+ Add link (https://…)" value={url} onChange={(e) => setUrl(e.target.value)} />
        <button type="submit" className="btn-ghost py-1 text-xs" disabled={!url.trim()}>
          Add
        </button>
      </form>
    </section>
  );
}

// Places a new step around the one that is open.
export function AddAround({ view }: { view: WindowView }) {
  const { app, ui } = useApp();
  const [title, setTitle] = useState("");
  const { taskId, stepId, dependsOn, followers } = view;

  const add = (after: string[], before: string[]) =>
    void app.dispatch({ type: "step.add", taskId, title, after, before, strict: ui.store.get().needsEarlier }).then((ok) => ok && setTitle(""));
  const placed = stepId
    ? ([
        ["← Before this", dependsOn, [stepId]],
        ["Side by side", dependsOn, followers],
        ["→ After this", [stepId], followers],
      ] as const)
    : [];

  return (
    <section className="min-w-0 space-y-2" aria-label="Add a step">
      <h3 className="text-sm font-semibold">Add a step</h3>
      <form
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (title.trim()) add(stepId ? [stepId] : [], stepId ? followers : []);
        }}
      >
        <input className="field" aria-label="New step" placeholder="+ Add step (Enter)" value={title} onChange={(e) => setTitle(e.target.value)} />
        {title.trim() && <NeedsEarlier />}
        <div className="flex flex-wrap gap-2">
          {placed.map(([label, after, before]) => (
            <button key={label} type="button" className="btn-ghost py-1 text-xs" disabled={!title.trim()} onClick={() => add([...after], [...before])}>
              {label}
            </button>
          ))}
        </div>
      </form>
    </section>
  );
}
