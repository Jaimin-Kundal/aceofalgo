import type { Metadata, Viewport } from "next";
import { Rozha_One, Hanken_Grotesk, Martian_Mono } from "next/font/google";
import "@/styles/globals.css";
import { SettingsProvider } from "@/components/settings/SettingsProvider";
import { SiteHeader } from "@/components/nav/SiteHeader";
import { TransitionProvider } from "@/components/nav/TransitionProvider";
import { LeagueBanner } from "@/components/nav/LeagueBanner";
import { SiteFooter } from "@/components/nav/SiteFooter";
import { SETTINGS_BOOT_SCRIPT } from "@/lib/settings";
import { event } from "@/config/event";

const display = Rozha_One({ subsets: ["latin"], weight: "400", variable: "--ff-display", display: "swap", adjustFontFallback: false });
const body = Hanken_Grotesk({ subsets: ["latin"], variable: "--ff-body", display: "swap" });
const mono = Martian_Mono({ subsets: ["latin"], axes: ["wdth"], variable: "--ff-mono", display: "swap" });

export const metadata: Metadata = {
  title: { default: `${event.name}: a poker bot league at ${event.institute}`, template: `%s · ${event.name}` },
  description: `${event.pitch} Free entry; chips are points only. ${event.entry.rule} at ${event.institute}.`,
  openGraph: { title: event.name, description: event.tagline, type: "website" },
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#16060a" },
    { media: "(prefers-color-scheme: light)", color: "#fbf3e4" },
  ],
  width: "device-width",
  initialScale: 1,
};

/** Pages stay static and refresh when a round ends; this is the safety net. */
export const revalidate = 3600;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${display.variable} ${body.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SETTINGS_BOOT_SCRIPT }} />
      </head>
      <body>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <SettingsProvider>
          <TransitionProvider>
            <LeagueBanner />
            <SiteHeader />
            <main id="main" tabIndex={-1}>
              {children}
            </main>
            <SiteFooter />
          </TransitionProvider>
        </SettingsProvider>
      </body>
    </html>
  );
}
