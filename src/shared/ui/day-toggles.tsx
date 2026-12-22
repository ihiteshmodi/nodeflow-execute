const DAYS = ["S", "M", "T", "W", "T", "F", "S"];
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function DayToggles({ value, onChange }: { value: number[]; onChange: (days: number[]) => void }) {
  return (
    <div className="flex gap-1" role="group" aria-label="Days of the week">
      {DAYS.map((letter, day) => {
        const on = value.includes(day);
        return (
          <button
            key={day}
            type="button"
            aria-label={DAY_NAMES[day]}
            aria-pressed={on}
            className={`h-8 w-8 cursor-pointer rounded-full border text-xs ${on ? "border-ready bg-ready/20 text-ink" : "border-line text-muted"}`}
            onClick={() => onChange(on ? value.filter((d) => d !== day) : [...value, day].sort())}
          >
            {letter}
          </button>
        );
      })}
    </div>
  );
}
