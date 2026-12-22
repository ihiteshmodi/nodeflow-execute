import type { Metadata } from "next";
import { TopBar } from "@/modules/dashboard/top-bar/top-bar";
import { QuickDrawer } from "@/modules/execution/quick-tray/quick-drawer";
import { ReviewModal } from "@/modules/execution/review/review-modal";
import { Builders } from "@/modules/execution/routine-builder/builders";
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
          <main className="pt-16">{children}</main>
          <ReviewModal />
          <QuickDrawer />
          <Builders />
        </AppProvider>
      </body>
    </html>
  );
}
