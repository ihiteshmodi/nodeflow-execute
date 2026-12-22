"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { Comment } from "@/modules/tasks/domain/comments";
import { useApp, useAppView } from "@/shared/composition/app-provider";
import { timeAgo } from "@/shared/calendar/time-ago";
import { GrowingText } from "./growing-text";

const when = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

// Enter saves; Shift+Enter starts a new line.
const onEnter = (save: () => void) => (event: KeyboardEvent) => {
  if (event.key !== "Enter" || event.shiftKey) return;
  event.preventDefault();
  save();
};

export function Comments({ comments, taskId, stepId }: { comments: Comment[]; taskId: string; stepId: string | null }) {
  const { app } = useApp();
  const [text, setText] = useState("");
  const unsent = useRef("");

  function add() {
    const typed = unsent.current.trim();
    if (!typed) return;
    unsent.current = "";
    setText("");
    void app.dispatch({ type: "task.addComment", taskId, stepId, text: typed }).then((ok) => {
      if (ok) return;
      unsent.current = typed;
      setText(typed);
    });
  }

  // A comment still being typed is kept when the window closes.
  useEffect(
    () => () => {
      const typed = unsent.current.trim();
      const task = app.store.get().state.tasks.find((t) => t.id === taskId);
      if (!typed || !task) return;
      const step = task.steps.find((s) => s.id === stepId);
      void app.dispatch({ type: "task.addComment", taskId, stepId: step?.id ?? null, text: typed });
    },
    [app, taskId, stepId],
  );

  return (
    <section className="min-w-0 space-y-2" aria-label="Comments">
      <h3 className="text-sm font-semibold">
        Comments {comments.length > 0 && <span className="font-normal text-muted">({comments.length})</span>}
      </h3>
      <div className="flex min-w-0 items-end gap-2">
        <GrowingText
          className="field flex-1"
          aria-label="Add a comment"
          placeholder="Add a comment: where did you get to? (Enter)"
          value={text}
          onChange={(e) => {
            unsent.current = e.target.value;
            setText(e.target.value);
          }}
          onKeyDown={(event) => onEnter(add)(event)}
        />
        <button type="button" className="btn-ghost text-xs" disabled={!text.trim()} onClick={add}>
          Add
        </button>
      </div>
      <ul className="space-y-2">
        {comments.map((comment) => (
          <Entry key={comment.id} comment={comment} taskId={taskId} />
        ))}
      </ul>
    </section>
  );
}

function Entry({ comment, taskId }: { comment: Comment; taskId: string }) {
  const { app } = useApp();
  const { now } = useAppView();
  const [draft, setDraft] = useState<string | null>(null);
  const ids = { taskId, commentId: comment.id };
  const save = () => void app.dispatch({ type: "task.editComment", ...ids, text: draft ?? "" }).then((ok) => ok && setDraft(null));

  return (
    <li className="min-w-0 rounded-lg border border-line bg-bg px-3 py-2">
      <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-muted">
        <span title={comment.at}>
          {when(comment.at)} · {timeAgo(comment.at, Math.max(now, Date.parse(comment.at)))}
          {comment.edited && " · edited"}
        </span>
        {draft === null && (
          <span className="ml-auto flex gap-2">
            <button type="button" className="cursor-pointer hover:text-ink" onClick={() => setDraft(comment.text)}>
              Edit
            </button>
            <button
              type="button"
              className="cursor-pointer hover:text-alert"
              onClick={() => {
                if (window.confirm("Delete this comment?")) void app.dispatch({ type: "task.deleteComment", ...ids });
              }}
            >
              Delete
            </button>
          </span>
        )}
      </div>
      {draft === null ? (
        <p className="text-sm break-words whitespace-pre-wrap">{comment.text}</p>
      ) : (
        <div className="space-y-2">
          <GrowingText
            autoFocus
            className="field w-full"
            aria-label="Edit comment"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(event) => {
              // Escape leaves the edit, not the window.
              if (event.key === "Escape") {
                event.stopPropagation();
                setDraft(null);
              } else onEnter(save)(event);
            }}
          />
          <div className="flex gap-2">
            <button type="button" className="btn-done py-0.5 text-xs" disabled={!draft.trim()} onClick={save}>
              Save
            </button>
            <button type="button" className="btn-ghost py-0.5 text-xs" onClick={() => setDraft(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
