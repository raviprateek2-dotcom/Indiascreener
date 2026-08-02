import type { Metadata } from "next";
import "./globals.css";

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
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
