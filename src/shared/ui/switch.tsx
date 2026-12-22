"use client";

// One switch for "on the dashboard", used on backlog rows and in the task window.
export function Switch({ on, label, text, disabled, onChange }: { on: boolean; label: string; text?: string; disabled?: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      title={label}
      disabled={disabled}
      className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 text-xs whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-40 ${on ? "text-ready" : "text-muted hover:text-ink"}`}
      onClick={() => onChange(!on)}
    >
      <span aria-hidden className={`relative h-4 w-7 rounded-full transition-colors ${on ? "bg-ready" : "bg-line"}`}>
        <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-ink transition-all ${on ? "left-3.5" : "left-0.5"}`} />
      </span>
      {text}
    </button>
  );
}
