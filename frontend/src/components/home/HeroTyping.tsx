"use client";

import { useEffect, useState } from "react";

const PHRASES = [
  "Find multi-baggers",
  "Screen for high ROE",
  "Discover dividend yields",
  "Track insider buying",
  "Analyze quarterly growth",
];

export function HeroTyping() {
  const [text, setText] = useState("");
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const currentPhrase = PHRASES[phraseIndex];
    let timeout: NodeJS.Timeout;

    if (isDeleting) {
      if (text === "") {
        setIsDeleting(false); // eslint-disable-line react-hooks/set-state-in-effect -- typing animation state machine
        setPhraseIndex((prev) => (prev + 1) % PHRASES.length); // eslint-disable-line react-hooks/set-state-in-effect -- typing animation state machine
        timeout = setTimeout(() => {}, 500); // pause before typing next
      } else {
        timeout = setTimeout(() => setText(text.slice(0, -1)), 50);
      }
    } else {
      if (text === currentPhrase) {
        timeout = setTimeout(() => setIsDeleting(true), 2500); // pause at end of word
      } else {
        timeout = setTimeout(() => setText(currentPhrase.slice(0, text.length + 1)), 100);
      }
    }

    return () => clearTimeout(timeout);
  }, [text, isDeleting, phraseIndex]);

  return (
    <span className="inline-block min-w-[280px] text-accent text-left">
      {text}
      <span className="animate-pulse">|</span>
    </span>
  );
}
