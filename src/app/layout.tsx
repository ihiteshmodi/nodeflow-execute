import type { Metadata } from "next";
import { TopBar } from "@/modules/dashboard/top-bar/top-bar";
import { Builders } from "@/modules/execution/routine-builder/builders";
import { DetailsPanel } from "@/modules/tasks/task-map/details-panel";
import { UndoBar } from "@/modules/tasks/undo-bar";
import { AppProvider } from "@/shared/composition/app-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "NodeFlow Execute",
  description: "Turn a backlog into finished work",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">
        <AppProvider>
          <TopBar />
          <main className="pt-16 pb-20">{children}</main>
          <DetailsPanel />
          <Builders />
          <UndoBar />
        </AppProvider>
      </body>
    </html>
  );
}
