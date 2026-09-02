import type { Metadata } from "next";
import Script from "next/script";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";

import { EmailVerificationBanner } from "@/components/EmailVerificationBanner";
import { OfflineBanner } from "@/components/OfflineBanner";
import { ServiceWorkerRegistration } from "@/components/ServiceWorkerRegistration";
import { SessionProvider } from "@/components/SessionProvider";
import { SiteHeader } from "@/components/SiteHeader";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { Footer } from "@/components/Footer";
import { ThemeProvider } from "@/components/ThemeProvider";
import { UmamiScript } from "@/components/UmamiScript";
import { WebVitals } from "@/components/WebVitals";
import { RouteAnnouncer } from "@/components/RouteAnnouncer";
import { themeInitScript } from "@/lib/theme";

import { Toaster } from "@/components/Toaster";
import { WorkspaceTabsProvider } from "@/components/workspace/WorkspaceTabsContext";
import { WorkspaceTabBar } from "@/components/workspace/WorkspaceTabBar";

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
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://www.thescreener.in"),
  title: {
    default: "TheScreener — Financial Intelligence for Indian Markets",
    template: "%s · TheScreener",
  },
  description:
    "Fundamental and technical stock screening, financial statements, and valuation analytics for 1,000 Indian listed companies. Pure signal, zero clutter.",
  keywords: [
    "TheScreener",
    "Stock Screener India",
    "Nifty 500",
    "Nifty 1000",
    "Indian Stock Market",
    "Fundamental Analysis",
    "NSE Bhavcopy",
    "DuPont ROE Analysis",
    "Technical Indicators",
    "Financial Ratios",
  ],
  authors: [{ name: "TheScreener Team" }],
  creator: "TheScreener",
  publisher: "TheScreener",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "TheScreener",
  },
  openGraph: {
    title: "TheScreener — Financial Intelligence for Indian Markets",
    description:
      "Fundamental and technical stock screening, financial statements, and valuation analytics for 1,000 Indian listed companies.",
    url: process.env.NEXT_PUBLIC_APP_URL || "https://www.thescreener.in",
    siteName: "TheScreener",
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "TheScreener — Financial Intelligence for Indian Markets",
    description:
      "Fundamental and technical stock screening, financial statements, and valuation analytics for 1,000 Indian listed companies.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${inter.variable}`}
      data-scroll-behavior="smooth"
      // themeInitScript below runs before hydration and calls
      // classList.add("light"|"dark") directly on this element -- a
      // deliberate DOM mutation, not a bug, but one React can't know
      // that: since nothing in this component's own render output ever
      // adds a theme class (ThemeProvider applies it imperatively, via
      // an effect, well after hydration), React's hydration reconciler
      // sees the script's earlier mutation as this element's className
      // disagreeing with what JSX alone would produce and logs "A tree
      // hydrated but some attributes... didn't match" on every single
      // page load. suppressHydrationWarning tells React to accept the
      // DOM's actual attributes here rather than fight a difference
      // this app produces on purpose. Scoped to this one element only --
      // it does not suppress mismatches anywhere else in the tree.
      suppressHydrationWarning
    >
      <head>
        {/* Resolves the theme before first paint. Without it, a
            light-mode reader gets a full-screen flash of dark on every
            navigation, because the class can only be applied after
            hydration otherwise. Content is a fixed string from our own
            module — no user input reaches it. */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <UmamiScript />
        <link rel="apple-touch-icon" href="/icons/icon-192.png" />
        {/* Mobile browser chrome tint. A meta content attribute is a
            plain string read before any CSS loads, so it can't
            reference var(--color-accent) the way everything else does
            — same constraint global-error.tsx documents for its own
            hardcoded colours. Two tags, not one, so the chrome matches
            each theme's real accent (globals.css's light/dark
            --color-accent) instead of a third, unrelated value. */}
        {/* eslint-disable-next-line no-restricted-syntax */}
        <meta name="theme-color" content="#89620A" media="(prefers-color-scheme: light)" />
        {/* eslint-disable-next-line no-restricted-syntax */}
        <meta name="theme-color" content="#F0B429" media="(prefers-color-scheme: dark)" />
      </head>
      {/* SessionProvider and ThemeProvider are client components wrapping
          server-rendered children — the pages themselves stay server
          components and keep their SSR/SEO behaviour. Only the header,
          the theme machinery, and the private pages are client-side.
          ThemeProvider is the single owner of `resolved`; every consumer
          (ThemeToggle, PriceChart, the Recharts components) reads the
          same context value rather than computing its own, which is the
          only way they stay in sync with each other. */}
      <body className="min-h-screen flex flex-col bg-base text-text-primary font-sans antialiased" suppressHydrationWarning>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:bg-accent focus:px-4 focus:py-2 focus:text-body focus:font-medium focus:text-[color:theme(colors.base)] focus:shadow-lg"
        >
          Skip to content
        </a>
        <RouteAnnouncer />
        <ThemeProvider>
          <SessionProvider>
            <WorkspaceTabsProvider>
              <div className="flex min-h-screen flex-col">
                <OfflineBanner />
                <SiteHeader />
                <WorkspaceTabBar />
                <EmailVerificationBanner />
                <div id="main-content" className="flex-1 w-full">{children}</div>
                <Footer />
                <MobileBottomNav />
              </div>
              <Toaster />
            </WorkspaceTabsProvider>
          </SessionProvider>
        </ThemeProvider>
        <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />
        <ServiceWorkerRegistration />
        <WebVitals />
      </body>
    </html>
  );
}
