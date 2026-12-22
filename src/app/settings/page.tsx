"use client";

import { SettingsForm } from "@/modules/settings/settings-form";
import { useAppView } from "@/shared/composition/app-provider";

export default function SettingsPage() {
  const { state, ready, status } = useAppView();
  if (!ready) {
    return <p className="p-6 text-sm text-muted">{status === "failed" ? "Could not load your data." : "Loading…"}</p>;
  }
  return (
    <div className="mx-auto max-w-2xl space-y-4 p-5">
      <h1 className="text-lg font-semibold">Settings</h1>
      <SettingsForm saved={state.settings} />
    </div>
  );
}
