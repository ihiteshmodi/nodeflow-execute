import type { Metadata } from "next";
import { TopBar } from "@/modules/dashboard/top-bar/top-bar";
import { Builders } from "@/modules/execution/routine-builder/builders";
import { DetailWindow } from "@/modules/tasks/detail-window/detail-window";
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
          <DetailWindow />
          <Builders />
        </AppProvider>
      </body>
    </html>
  );
}
