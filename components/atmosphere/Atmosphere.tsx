"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

interface SpeckSpec {
  left: string;
  top: string;
  size: number;
  delay: number;
  duration: number;
  tone: "gold" | "sage" | "plum";
}

/** Staggered rising specks — festival-light dust. Ambient period stays in the 14-24s budget. */
const HERO_SPECKS: SpeckSpec[] = [
  { left: "6%", top: "68%", size: 5, delay: 0, duration: 18, tone: "gold" },
  { left: "14%", top: "84%", size: 3, delay: 4, duration: 21, tone: "plum" },
  { left: "24%", top: "92%", size: 4, delay: 9, duration: 16, tone: "gold" },
  { left: "38%", top: "78%", size: 3, delay: 2, duration: 24, tone: "sage" },
  { left: "52%", top: "88%", size: 6, delay: 6, duration: 19, tone: "gold" },
  { left: "64%", top: "94%", size: 3, delay: 12, duration: 22, tone: "plum" },
  { left: "74%", top: "82%", size: 4, delay: 3, duration: 15, tone: "sage" },
  { left: "84%", top: "90%", size: 5, delay: 8, duration: 20, tone: "gold" },
  { left: "92%", top: "72%", size: 3, delay: 15, duration: 17, tone: "sage" },
  { left: "45%", top: "70%", size: 2, delay: 11, duration: 23, tone: "gold" },
];

const CALM_SPECKS: SpeckSpec[] = [
  { left: "12%", top: "80%", size: 4, delay: 2, duration: 22, tone: "gold" },
  { left: "30%", top: "90%", size: 3, delay: 9, duration: 24, tone: "sage" },
  { left: "70%", top: "86%", size: 3, delay: 5, duration: 21, tone: "gold" },
  { left: "88%", top: "78%", size: 4, delay: 14, duration: 23, tone: "plum" },
];

/**
 * Layered CSS atmosphere: a directional glow + drifting colour blobs (far
 * layer) and slow rising specks (near layer). Mouse parallax uses the
 * exponential-damping pattern from the immersive-3d-web skill, kept small
 * (≤16px), skipped for reduced-motion users and coarse pointers, and paused
 * while the tab is hidden. Pure CSS/SVG — no WebGL, no extra dependencies.
 */
export function Atmosphere({
  variant = "hero",
  className,
}: {
  variant?: "hero" | "calm";
  className?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const farRef = useRef<HTMLDivElement>(null);
  const nearRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    if (reduced || coarse) return; // static layers only; CSS already froze animation

    let raf = 0;
    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;
    let hidden = false;
    let last = performance.now();

    const onMove = (e: MouseEvent) => {
      targetX = e.clientX / window.innerWidth - 0.5;
      targetY = e.clientY / window.innerHeight - 0.5;
    };
    const onVisibility = () => {
      hidden = document.visibilityState === "hidden";
      if (!hidden) last = performance.now();
    };
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (hidden) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const k = 1 - Math.exp(-dt * 3.5);
      curX += (targetX - curX) * k;
      curY += (targetY - curY) * k;
      // Far layers move less and against the mouse; near layers follow — depth.
      farRef.current?.style.setProperty("--px", `${(-curX * 9).toFixed(2)}px`);
      farRef.current?.style.setProperty("--py", `${(-curY * 6).toFixed(2)}px`);
      nearRef.current?.style.setProperty("--px", `${(curX * 16).toFixed(2)}px`);
      nearRef.current?.style.setProperty("--py", `${(curY * 10).toFixed(2)}px`);
    };

    window.addEventListener("mousemove", onMove);
    document.addEventListener("visibilitychange", onVisibility);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const specks = variant === "hero" ? HERO_SPECKS : CALM_SPECKS;

  return (
    <div
      ref={rootRef}
      aria-hidden
      className={cn("atmosphere", variant === "calm" && "atmosphere-calm", className)}
    >
      <div ref={farRef} className="atmosphere-far">
        <span className="glow-sun" />
        <span className="blob blob-a" />
        <span className="blob blob-b" />
      </div>
      <div ref={nearRef} className="atmosphere-near">
        {specks.map((s, i) => (
          <span
            key={i}
            className={cn("speck", `speck-${s.tone}`)}
            style={{
              left: s.left,
              top: s.top,
              width: s.size,
              height: s.size,
              animationDelay: `${s.delay}s`,
              animationDuration: `${s.duration}s`,
            }}
          />
        ))}
      </div>
    </div>
  );
}
