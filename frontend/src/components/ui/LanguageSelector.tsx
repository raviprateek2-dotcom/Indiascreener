"use client";

import React, { useState } from "react";
import { Languages } from "lucide-react";
import { SupportedLanguage } from "@/lib/i18n";
import { triggerHaptic } from "@/lib/haptics";

export function LanguageSelector({
  currentLang = "en",
  onLanguageChange,
}: {
  currentLang?: SupportedLanguage;
  onLanguageChange?: (lang: SupportedLanguage) => void;
}) {
  const [lang, setLang] = useState<SupportedLanguage>(currentLang);

  const options: { code: SupportedLanguage; label: string; nativeName: string }[] = [
    { code: "en", label: "EN", nativeName: "English" },
    { code: "hi", label: "हिं", nativeName: "हिंदी" },
    { code: "gu", label: "ગુજ", nativeName: "ગુજરાતી" },
    { code: "ta", label: "தமி", nativeName: "தமிழ்" },
  ];

  const handleSelect = (code: SupportedLanguage) => {
    triggerHaptic("selection");
    setLang(code);
    onLanguageChange?.(code);
  };

  return (
    <div className="flex items-center gap-1 p-1 rounded-lg bg-surface-muted border border-border/60">
      <div className="pl-1.5 pr-1 text-text-muted">
        <Languages className="w-3.5 h-3.5" />
      </div>
      {options.map((opt) => (
        <button
          key={opt.code}
          type="button"
          onClick={() => handleSelect(opt.code)}
          aria-label={`Switch language to ${opt.nativeName}`}
          className={`px-2 py-0.5 text-xs font-bold font-mono rounded transition-colors press-scale ${
            lang === opt.code
              ? "bg-accent text-accent-contrast shadow-xs"
              : "text-text-secondary hover:text-text-primary"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
