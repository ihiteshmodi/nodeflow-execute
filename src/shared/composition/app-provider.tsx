"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { localDate, routineDate } from "@/shared/calendar/calendar-day";
import type { Observable } from "@/shared/client/observable";
import { createBrowserApp, type BrowserApp } from "./browser-app";

const AppContext = createContext<BrowserApp | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [app] = useState(createBrowserApp);
  useEffect(() => app.start(), [app]);
  return <AppContext value={app}>{children}</AppContext>;
}

export function useApp(): BrowserApp {
  const app = useContext(AppContext);
  if (!app) throw new Error("useApp must be used inside AppProvider");
  return app;
}

export function useStore<T>(observable: Observable<T>): T {
  return useSyncExternalStore(observable.subscribe, observable.get, observable.getInitial);
}

// What screens render from: the loaded state plus the current time and calendar day.
export function useAppView() {
  const { app, clock } = useApp();
  const snapshot = useStore(app.store);
  const now = useStore(clock);
  const ready = snapshot.status === "ready" && now > 0;
  const { resetHour } = snapshot.state.settings;
  return {
    ...snapshot,
    ready,
    now,
    today: ready ? localDate(new Date(now)) : "",
    routineDay: ready ? routineDate(new Date(now), resetHour) : "",
  };
}
