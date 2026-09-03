import type { Metadata } from "next";
import Script from "next/script";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";

import { Suspense } from "react";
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
import { RouteProgressBeam } from "@/components/ui/RouteProgressBeam";
import { themeInitScript } from "@/lib/theme";

import { Toaster } from "@/components/Toaster";
import { WorkspaceTabsProvider } from "@/components/workspace/WorkspaceTabsContext";
import { WorkspaceTabBar } from "@/components/workspace/WorkspaceTabBar";
import { KeyboardShortcutProvider } from "@/components/ui/KeyboardShortcutProvider";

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
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
    shortcut: "/icons/icon-192.png",
  },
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
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <UmamiScript />
        <link rel="apple-touch-icon" href="/icons/icon-192.png" />
        {/* eslint-disable-next-line no-restricted-syntax */}
        <meta name="theme-color" content="#89620A" media="(prefers-color-scheme: light)" />
        {/* eslint-disable-next-line no-restricted-syntax */}
        <meta name="theme-color" content="#F0B429" media="(prefers-color-scheme: dark)" />
      </head>
      <body className="min-h-screen flex flex-col bg-base text-text-primary font-sans antialiased" suppressHydrationWarning>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:bg-accent focus:px-4 focus:py-2 focus:text-body focus:font-medium focus:text-[color:theme(colors.base)] focus:shadow-lg"
        >
          Skip to content
        </a>
        <Suspense fallback={null}>
          <RouteProgressBeam />
        </Suspense>
        <RouteAnnouncer />
        <ThemeProvider>
          <SessionProvider>
            <KeyboardShortcutProvider>
              <WorkspaceTabsProvider>
                <div className="flex min-h-screen flex-col">
                  <OfflineBanner />
                  <SiteHeader />
                  <WorkspaceTabBar />
                  <EmailVerificationBanner />
                  <div id="main-content" className="flex-1 w-full pb-16 lg:pb-0">{children}</div>
                  <Footer />
                  <MobileBottomNav />
                </div>
                <Toaster />
              </WorkspaceTabsProvider>
            </KeyboardShortcutProvider>
          </SessionProvider>
        </ThemeProvider>
        <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />
        <ServiceWorkerRegistration />
        <WebVitals />
      </body>
    </html>
  );
}
