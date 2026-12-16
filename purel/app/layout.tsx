import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import localFont from "next/font/local";

import "./globals.css";
import { AnnouncementBar } from "@/components/AnnouncementBar";
import { CartDrawer } from "@/components/CartDrawer";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { Providers } from "@/components/Providers";
import { site } from "@/data/site";

/** Editorial accent face for a few words in each headline (SIL Open Font License). */
const instrument = localFont({
  src: [
    { path: "./fonts/InstrumentSerif-Regular.woff2", style: "normal", weight: "400" },
    { path: "./fonts/InstrumentSerif-Italic.woff2", style: "italic", weight: "400" },
  ],
  variable: "--font-instrument",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name} — Automatic Window Cleaning Robot`,
    template: `%s — ${site.name}`,
  },
  description: "Meet PUREL, an automatic window cleaning robot designed to make everyday window care simpler. Smart Living, Made Simple.",
  applicationName: site.name,
  openGraph: {
    type: "website",
    siteName: site.name,
    locale: "en_US",
    title: `${site.name} — Meet a Better Way to Clean Your Windows`,
    description: "Smart technology designed to make everyday window care simpler.",
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "PUREL window cleaning robot on a living-room window (concept render)" }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${site.name} — Meet a Better Way to Clean Your Windows`,
    description: "Smart technology designed to make everyday window care simpler.",
    images: ["/og.jpg"],
  },
};

export const viewport: Viewport = {
  themeColor: "#F5F1E8",
  viewportFit: "cover",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${GeistSans.variable} ${GeistMono.variable} ${instrument.variable}`}>
      <body className="min-h-dvh">
        <Providers>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-full focus:bg-teal focus:px-4 focus:py-2 focus:text-sm focus:text-white"
          >
            Skip to content
          </a>
          <div id="top" />
          <AnnouncementBar />
          <Header />
          <main id="main" tabIndex={-1} className="outline-none">
            {children}
          </main>
          <Footer />
          <CartDrawer />
        </Providers>
      </body>
    </html>
  );
}
