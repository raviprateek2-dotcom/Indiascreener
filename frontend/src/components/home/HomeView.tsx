"use client";

import React, { useState } from "react";
import { useSession } from "@/components/SessionProvider";
import { LandingPage } from "./LandingPage";
import { Disclaimer } from "../Disclaimer";

interface HomeViewProps {
  children: React.ReactNode;
}

export function HomeView({ children }: HomeViewProps) {
  const { status } = useSession();
  const [visitorOverride, setVisitorOverride] = useState<boolean>(false);

  // If signed in, or visitor explicitly requested the full market view
  if (status === "signed-in" || visitorOverride) {
    return (
      <div className="flex flex-col gap-2">
        {visitorOverride && (
          <div className="flex items-center justify-between border-b border-border/40 pb-3 mb-4">
            <span className="text-xs text-text-secondary">
              Viewing Markets in Public Visitor Mode
            </span>
            <button
              type="button"
              onClick={() => setVisitorOverride(false)}
              className="text-xs font-semibold text-accent hover:underline press-scale"
            >
              ← Back to Product Overview
            </button>
          </div>
        )}
        {children}
        <Disclaimer />
      </div>
    );
  }

  // Default for first-time visitors / signed out
  return (
    <div className="flex flex-col gap-8 animate-fade-in">
      <LandingPage onExploreMarkets={() => setVisitorOverride(true)} />
    </div>
  );
}
