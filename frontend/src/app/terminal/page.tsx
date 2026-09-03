import type { Metadata } from "next";
import { MultiPaneTerminal } from "@/components/terminal/MultiPaneTerminal";

export const metadata: Metadata = {
  title: "Multi-Pane Terminal Workspace — TheScreener",
  description:
    "Institutional 4-pane multi-chart terminal workspace with live technical candlesticks, NSE Option Chain, order flow delivery volume, and real-time exchange announcements.",
};

export default function TerminalPage() {
  return (
    <main id="main-content" className="w-full">
      <MultiPaneTerminal />
    </main>
  );
}
