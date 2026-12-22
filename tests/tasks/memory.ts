import type { UiMemory } from "@/shared/client/ui-store";

// Browser storage, as the UI store sees it: values come back as fresh copies.
export function memory(): UiMemory {
  const saved = new Map<string, string>();
  return {
    load: (key) => JSON.parse(saved.get(key) ?? "null"),
    save: (key, value) => void saved.set(key, JSON.stringify(value)),
  };
}
