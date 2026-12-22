"use client";

import { Check, Copy, FileText, Lock, Play } from "lucide-react";
import { useState } from "react";
import { useApp, useStore } from "@/shared/composition/app-provider";
import type { StepView } from "./board-presenter";

export interface StepOwner {
  id: string;
  title: string;
}

const STYLES = {
  done: "border-done",
  ready: "border-ready shadow-[0_0_14px_rgba(59,130,246,0.35)]",
  initiated: "border-ready/60",
  locked: "border-line text-muted opacity-70",
};

export function StepNode({ pipeline, step }: { pipeline: StepOwner; step: StepView }) {
  const { app, ui, timer, chime } = useApp();
  const { flashStepId } = useStore(timer.store);
  const [showOutput, setShowOutput] = useState(false);
  const [copied, setCopied] = useState(false);
  const ids = { pipelineId: pipeline.id, stepId: step.id };
  const flash = flashStepId === step.id ? "animate-pulse ring-2 ring-done" : "";

  function startWork() {
    chime.prime();
    void timer.kickOff({
      key: `${pipeline.id}:${step.id}`,
      itemType: "pipeline",
      label: step.title,
      pipelineName: pipeline.title,
      stepId: step.id,
    });
  }

  return (
    <div className={`flex h-full flex-col gap-1.5 overflow-hidden rounded-lg border bg-bg p-2.5 ${STYLES[step.state]}`}>
      <div className="flex items-start gap-1.5 text-sm font-medium">
        {step.state === "done" ? <Check size={15} className="mt-0.5 shrink-0 text-done" /> : null}
        {step.state === "locked" ? <Lock size={14} className="mt-0.5 shrink-0" /> : null}
        <span className="line-clamp-2 flex-1" title={step.title}>
          {step.number}. {step.title}
        </span>
        {step.notePath && (
          <span title={`Note: ${step.notePath}`} aria-label={`Note: ${step.notePath}`}>
            <FileText size={14} className="mt-0.5 shrink-0 text-muted" />
          </span>
        )}
        {step.promptTemplate && step.state !== "done" && (
          <button
            type="button"
            className="shrink-0 cursor-pointer text-muted hover:text-ink"
            aria-label="Copy agent prompt"
            title={copied ? "Copied" : "Copy agent prompt"}
            onClick={() => void navigator.clipboard.writeText(step.promptTemplate!).then(() => setCopied(true))}
          >
            {copied ? <Check size={14} className="mt-0.5 text-done" /> : <Copy size={14} className="mt-0.5" />}
          </button>
        )}
      </div>

      {step.state === "done" && <span className="text-xs text-done">Done</span>}
      {step.state === "locked" && <span className="text-xs">{step.lockedLabel}</span>}

      {step.state === "ready" && (
        <div className="mt-auto space-y-1.5">
          <div className="text-xs text-ready">Ready to Kick Off</div>
          <button type="button" className="btn-done w-full py-1 text-xs" onClick={startWork}>
            <Play size={12} /> Start
          </button>
          <div className={`grid grid-cols-2 gap-1.5 rounded-lg ${flash}`}>
            <button type="button" className="btn-ghost px-1 py-1 text-xs" onClick={() => void app.dispatch({ type: "pipeline.completeStep", ...ids })}>
              Mark Done
            </button>
            <button
              type="button"
              className="btn-ghost px-1 py-1 text-xs"
              title="Hand this step to an AI agent"
              onClick={() => void app.dispatch({ type: "pipeline.initiateStep", ...ids })}
            >
              Mark Initiated
            </button>
          </div>
        </div>
      )}

      {step.state === "initiated" && (
        <div className="mt-auto space-y-1.5">
          <span className="pill max-w-full truncate border-ready/50 text-ready" title={step.initiatedLabel ?? ""}>
            {step.initiatedLabel}
          </span>
          {showOutput && (
            <p className="max-h-10 overflow-y-auto text-xs text-muted">{step.agentNote ?? "No agent output recorded yet."}</p>
          )}
          <div className="grid grid-cols-2 gap-1.5">
            <button type="button" className="btn-ghost px-1 py-1 text-xs" aria-expanded={showOutput} onClick={() => setShowOutput(!showOutput)}>
              View Output
            </button>
            <button type="button" className="btn-done px-1 py-1 text-xs" onClick={() => ui.openReview(ids)}>
              Verify
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
