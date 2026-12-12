import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { MobileTopBar, Sidebar } from "@/components/layout/sidebar";
import { SystemStatusProvider } from "@/components/layout/system-status-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CursorGlow } from "@/components/ui/cursor-glow";
import "@fontsource-variable/inter-tight";
import "@fontsource/space-grotesk/700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "88 · Командный центр", template: "%s · 88" },
  applicationName: "88",
  description:
    "Локальный центр управления Shopify-бизнесом с шестью AI-агентами.",
};

export const viewport: Viewport = {
  themeColor: "#0f1412",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ru"
      className={`dark ${GeistSans.variable} ${GeistMono.variable} h-full`}
    >
      <body className="min-h-full font-sans">
        <TooltipProvider>
          <SystemStatusProvider>
            <div className="flex min-h-dvh">
              <Sidebar />
              <div className="flex min-w-0 flex-1 flex-col">
                <MobileTopBar />
                <main className="mx-auto w-full max-w-[1480px] flex-1 px-4 py-5 md:px-7 md:py-6">
                  {children}
                </main>
              </div>
            </div>
          </SystemStatusProvider>
        </TooltipProvider>
        <CursorGlow />
      </body>
    </html>
  );
}
