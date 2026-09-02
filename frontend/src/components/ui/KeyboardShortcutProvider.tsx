"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { KeyboardShortcutHelp } from "./KeyboardShortcutHelp";
import { useTheme } from "../ThemeProvider";

interface KeyboardShortcutContextType {
  openHelp: () => void;
  closeHelp: () => void;
  isHelpOpen: boolean;
}

const KeyboardShortcutContext = createContext<KeyboardShortcutContextType>({
  openHelp: () => {},
  closeHelp: () => {},
  isHelpOpen: false,
});

export function useKeyboardShortcuts() {
  return useContext(KeyboardShortcutContext);
}

export function KeyboardShortcutProvider({ children }: { children: React.ReactNode }) {
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [gPending, setGPending] = useState(false);
  const { preference, setPreference } = useTheme();
  const router = useRouter();

  const openHelp = useCallback(() => setIsHelpOpen(true), []);
  const closeHelp = useCallback(() => setIsHelpOpen(false), []);

  useEffect(() => {
    let gTimeout: NodeJS.Timeout | null = null;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Do not trigger when user is typing in inputs, textareas, selects, or contenteditables
      const activeEl = document.activeElement;
      const isInput =
        activeEl?.tagName === "INPUT" ||
        activeEl?.tagName === "TEXTAREA" ||
        activeEl?.tagName === "SELECT" ||
        activeEl?.getAttribute("contenteditable") === "true";

      if (isInput) return;

      // Handle Shift + T to toggle theme
      if ((e.key === "T" || e.key === "t") && e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setPreference(preference === "dark" ? "light" : "dark");
        return;
      }

      // Handle '?' to open help modal
      if (e.key === "?" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setIsHelpOpen((prev) => !prev);
        return;
      }

      // Handle Escape to close help modal
      if (e.key === "Escape" && isHelpOpen) {
        e.preventDefault();
        setIsHelpOpen(false);
        return;
      }

      // Handle 'g' sequence navigation (e.g. g then s -> screener)
      if (e.key.toLowerCase() === "g" && !e.ctrlKey && !e.metaKey && !e.altKey && !gPending) {
        setGPending(true);
        if (gTimeout) clearTimeout(gTimeout);
        gTimeout = setTimeout(() => setGPending(false), 1200);
        return;
      }

      if (gPending) {
        setGPending(false);
        if (gTimeout) clearTimeout(gTimeout);

        switch (e.key.toLowerCase()) {
          case "m":
            e.preventDefault();
            router.push("/");
            break;
          case "s":
            e.preventDefault();
            router.push("/screener");
            break;
          case "w":
            e.preventDefault();
            router.push("/watchlist");
            break;
          case "p":
            e.preventDefault();
            router.push("/portfolio");
            break;
          case "c":
            e.preventDefault();
            router.push("/compare");
            break;
          case "d":
            e.preventDefault();
            router.push("/discover");
            break;
          default:
            break;
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (gTimeout) clearTimeout(gTimeout);
    };
  }, [gPending, isHelpOpen, preference, router, setPreference]);

  return (
    <KeyboardShortcutContext.Provider value={{ openHelp, closeHelp, isHelpOpen }}>
      {children}
      <KeyboardShortcutHelp isOpen={isHelpOpen} onClose={closeHelp} />
    </KeyboardShortcutContext.Provider>
  );
}
