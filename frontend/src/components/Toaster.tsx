"use client";

/**
 * Toast notification container powered by sonner.
 *
 * Automatically syncs with ThemeProvider's resolved theme and styles
 * toasts using IndiScreener's design system tokens (dual palette, WCAG contrast).
 */

import { Toaster as SonnerToaster } from "sonner";
import { useTheme } from "./ThemeProvider";

export function Toaster() {
  const { resolved } = useTheme();

  return (
    <SonnerToaster
      theme={resolved}
      position="bottom-right"
      richColors={false}
      closeButton
      duration={4000}
      toastOptions={{
        className:
          "!bg-surface !text-text-primary !border-border !font-sans !rounded-lg !shadow-xl !px-4 !py-3 !text-body",
        descriptionClassName: "!text-text-secondary !text-label",
      }}
    />
  );
}

export { toast } from "sonner";
