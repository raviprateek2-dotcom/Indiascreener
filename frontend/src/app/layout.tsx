import type { Metadata } from "next";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";

import { SessionProvider } from "@/components/SessionProvider";
import { SiteHeader } from "@/components/SiteHeader";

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
      {/* SessionProvider is a client component wrapping server-rendered
          children — the pages themselves stay server components and keep
          their SSR/SEO behaviour. Only the header and the private pages
          are client-side. */}
      <body className="bg-base text-text-primary font-sans">
        <SessionProvider>
          <SiteHeader />
          {children}
        </SessionProvider>
      </body>
    </html>
  );
}
