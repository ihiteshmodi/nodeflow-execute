"use client";

import { Bot, X } from "lucide-react";
import { useState } from "react";
import { useApp, useAppView, useStore } from "@/shared/composition/app-provider";
import { Modal } from "@/shared/ui/modal";
import { presentReview } from "./review-presenter";

export function ReviewModal() {
  const { ui } = useApp();
  const { review } = useStore(ui.store);
  const { state, now, ready } = useAppView();
  if (!review || !ready) return null;

  const view = presentReview(state, now, review);
  const close = () => ui.openReview(null);

  return (
    <Modal label="Review Initiated Agent Task" onClose={close}>
      <div className="mb-4 flex items-center gap-2">
        <Bot size={20} className="text-ready" />
        <h2 className="flex-1 font-semibold">Review Initiated Agent Task</h2>
        <button type="button" className="btn-icon" aria-label="Close" onClick={close}>
          <X size={16} />
        </button>
      </div>

      {view.detail ? (
        <Detail key={view.detail.stepId} detail={view.detail} />
      ) : view.queue.length === 0 ? (
        <p className="text-sm text-muted">Nothing is waiting on an agent.</p>
      ) : (
        <ul className="space-y-1">
          {view.queue.map((item) => (
            <li key={item.stepId}>
              <button type="button" className="popover-item" onClick={() => ui.openReview(item)}>
                <span>
                  {item.pipelineTitle} → {item.stepTitle}
                </span>
                <span className="text-xs text-muted">Initiated {item.ago}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

function Detail({ detail }: { detail: NonNullable<ReturnType<typeof presentReview>["detail"]> }) {
  const { app, ui } = useApp();
  const [note, setNote] = useState(detail.agentNote);
  const ids = { pipelineId: detail.pipelineId, stepId: detail.stepId };

  async function finish(verify: boolean) {
    if (note.trim() !== detail.agentNote) {
      const saved = await app.dispatch({ type: "pipeline.noteStep", ...ids, agentNote: note });
      if (!saved) return;
    }
    if (verify && !(await app.dispatch({ type: "pipeline.completeStep", ...ids }))) return;
    ui.openReview(null);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium">
          {detail.pipelineTitle} → {detail.stepTitle}
        </span>
        <span className="pill border-ready/50 text-ready">Initiated {detail.ago}</span>
      </div>
      <p className="text-sm text-muted">{detail.confirm}</p>
      <textarea
        className="field min-h-20"
        aria-label="Agent note"
        placeholder="Agent note (optional), e.g. Agent reports schema generated · Migrations verified"
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={() => void finish(false)}>
          Keep In Flight
        </button>
        <button type="button" className="btn-done" onClick={() => void finish(true)}>
          Verify & Unlock Step {detail.stepNumber}
        </button>
      </div>
    </div>
  );
}
