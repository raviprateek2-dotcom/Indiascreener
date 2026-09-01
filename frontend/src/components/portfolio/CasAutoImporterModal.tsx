"use client";

import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { CasAutoImporter } from "./CasAutoImporter";

interface CasAutoImporterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportComplete: () => void;
}

export function CasAutoImporterModal({
  isOpen,
  onClose,
  onImportComplete,
}: CasAutoImporterModalProps) {
  const modalRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cas-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 md:p-10 bg-base/80 backdrop-blur-md animate-fade-in"
    >
      <div
        ref={modalRef}
        className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl bg-surface border border-border/80 shadow-2xl p-6 sm:p-8"
      >
        {/* Close trigger button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close CAS Importer"
          className="absolute top-5 right-5 p-2 rounded-xl border border-border/80 bg-surface hover:bg-elevated text-text-secondary hover:text-text-primary transition-colors press-scale"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Embedded Auto-Importer Component */}
        <CasAutoImporter
          onImportComplete={() => {
            onImportComplete();
            onClose();
          }}
          onCancel={onClose}
        />
      </div>
    </div>
  );
}
