import type { Metadata } from "next";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";

import { SessionProvider } from "@/components/SessionProvider";
import { SiteHeader } from "@/components/SiteHeader";
import { ThemeProvider } from "@/components/ThemeProvider";
import { themeInitScript } from "@/lib/theme";

// Design system typography — see tailwind.config.cjs and
// docs/DESIGN_SYSTEM.md. `display` (Fraunces) is headings/editorial only;
// `subsets`+`display: "swap"` keep this from costing real load time on
// the SSR'd company detail page (BUILD_PLAN's explicit SSR instruction).
const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-fraunces",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "IndiScreener",
  description:
    "Fundamental and technical stock screening for Nifty 100 Indian listed companies. Informational only — not investment advice.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${fraunces.variable} ${inter.variable}`}>
      <head>
        {/* Resolves the theme before first paint. Without it, a
            light-mode reader gets a full-screen flash of dark on every
            navigation, because the class can only be applied after
            hydration otherwise. Content is a fixed string from our own
            module — no user input reaches it. */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      {/* SessionProvider and ThemeProvider are client components wrapping
          server-rendered children — the pages themselves stay server
          components and keep their SSR/SEO behaviour. Only the header,
          the theme machinery, and the private pages are client-side.
          ThemeProvider is the single owner of `resolved`; every consumer
          (ThemeToggle, PriceChart, the Recharts components) reads the
          same context value rather than computing its own, which is the
          only way they stay in sync with each other. */}
      <body className="bg-base text-text-primary font-sans">
        <ThemeProvider>
          <SessionProvider>
            <SiteHeader />
            {children}
          </SessionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
