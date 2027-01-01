"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./LandingMatrix.module.css";

const SYMBOLS = "00112233445566778899%+−×÷=₹<>[]{}∑Δ";
const FRAME_INTERVAL = 1000 / 30;

let prngState = 0x5f3759df;
function nextUnit() {
  prngState = (Math.imul(prngState, 1664525) + 1013904223) >>> 0;
  return prngState / 4294967296;
}

function randomSymbol() {
  return SYMBOLS[Math.floor(nextUnit() * SYMBOLS.length)]!;
}

export function LandingMatrix() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const updatePlayback = useRef<((paused: boolean) => void) | null>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let lineHeight = 0;
    let frame = 0;
    let lastFrame: number | undefined;
    let manuallyPaused = false;

    type Stream = {
      x: number;
      y: number;
      speed: number;
      age: number;
      glyphs: string[];
    };
    let streams: Stream[] = [];

    const draw = (elapsed: number) => {
      context.clearRect(0, 0, width, height);
      for (const stream of streams) {
        stream.y += stream.speed * elapsed;
        if (stream.y > height + lineHeight * stream.glyphs.length) {
          stream.y = -nextUnit() * height * 0.45;
        }
        stream.age += elapsed;
        if (stream.age >= 0.16) {
          stream.glyphs.pop();
          stream.glyphs.unshift(randomSymbol());
          stream.age = 0;
        }

        for (const [index, symbol] of stream.glyphs.entries()) {
          const y = stream.y - index * lineHeight;
          if (y < -lineHeight || y > height + lineHeight) continue;
          const fade = 1 - index / stream.glyphs.length;
          context.globalAlpha = index === 0 ? 0.92 : 0.64 * fade * fade;
          context.fillText(symbol, stream.x, y);
        }
      }
    };

    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);

      const fontSize = width < 640 ? 13 : 15;
      const columnWidth = Math.max(width < 640 ? 22 : 28, width / 100);
      lineHeight = fontSize * 1.4;
      context.font =
        "500 " + fontSize + "px 'JetBrains Mono', ui-monospace, monospace";
      context.textBaseline = "middle";
      context.textAlign = "center";
      context.fillStyle = "#2dd4aa";
      streams = Array.from(
        { length: Math.ceil(width / columnWidth) },
        (_, column) => ({
          x: (column + 0.3 + nextUnit() * 0.4) * columnWidth,
          y: nextUnit() * (height + lineHeight * 10),
          speed: 34 + nextUnit() * 63,
          age: nextUnit() * 0.16,
          glyphs: Array.from(
            { length: 7 + Math.floor(nextUnit() * 13) },
            randomSymbol,
          ),
        }),
      );
      draw(0);
    };

    const animate = (now: number) => {
      lastFrame ??= now;
      const elapsed = now - lastFrame;
      if (elapsed >= FRAME_INTERVAL) {
        draw(Math.min(elapsed, 80) / 1000);
        lastFrame = now;
      }
      frame = window.requestAnimationFrame(animate);
    };

    const syncPlayback = () => {
      window.cancelAnimationFrame(frame);
      lastFrame = undefined;
      if (!manuallyPaused && !reducedMotion.matches && !document.hidden) {
        frame = window.requestAnimationFrame(animate);
      }
    };

    updatePlayback.current = (nextPaused) => {
      manuallyPaused = nextPaused;
      syncPlayback();
    };

    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", syncPlayback);
    reducedMotion.addEventListener("change", syncPlayback);
    resize();
    syncPlayback();

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", syncPlayback);
      reducedMotion.removeEventListener("change", syncPlayback);
      updatePlayback.current = null;
    };
  }, []);

  return (
    <>
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
      <button
        type="button"
        className={styles.control}
        onClick={() => {
          updatePlayback.current?.(!paused);
          setPaused(!paused);
        }}
      >
        {paused ? "Play background" : "Pause background"}
      </button>
    </>
  );
}
