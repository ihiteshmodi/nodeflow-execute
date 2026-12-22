"use client";

import { useState } from "react";
import { draftFrom, newDraft, toStepInputs } from "@/modules/execution/step-editor/step-draft";
import { StepsEditor } from "@/modules/execution/step-editor/steps-editor";
import { useApp, useAppView } from "@/shared/composition/app-provider";
import { Modal } from "@/shared/ui/modal";

export function PipelineBuilder({ pipelineId, onClose }: { pipelineId: string | null; onClose: () => void }) {
  const { app } = useApp();
  const { state, error } = useAppView();
  const existing = state.pipelines.find((p) => p.id === pipelineId);
  const [title, setTitle] = useState(existing?.title ?? "");
  const [steps, setSteps] = useState(() => (existing ? draftFrom(existing.nodes) : newDraft()));

  async function save() {
    const inputs = toStepInputs(steps);
    const saved = await app.dispatch(
      existing
        ? { type: "pipeline.update", pipelineId: existing.id, title, steps: inputs }
        : { type: "pipeline.create", title, steps: inputs },
    );
    if (saved) onClose();
  }

  const heading = existing ? "Edit Pipeline" : "New Pipeline";
  return (
    <Modal label={heading} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <h2 className="font-semibold">{heading}</h2>
        <input autoFocus className="field" placeholder="Pipeline name" aria-label="Pipeline name" value={title} onChange={(e) => setTitle(e.target.value)} />
        <StepsEditor steps={steps} onChange={setSteps} withLinks />
        {error && <p role="alert" className="text-sm text-alert">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-done">
            Save Pipeline
          </button>
        </div>
      </form>
    </Modal>
  );
}
