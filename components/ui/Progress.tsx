"use client";

import { cn } from "@/lib/utils";

export function Progress({
  value,
  max = 100,
  label,
  tone = "plum",
  className,
}: {
  value: number;
  max?: number;
  label: string;
  tone?: "plum" | "sage" | "gold" | "wine";
  className?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  const tones = {
    plum: "bg-plum-700",
    sage: "bg-sage-600",
    gold: "bg-gold-500",
    wine: "bg-wine-600",
  } as const;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.round(value)}
      className={cn("h-2 w-full overflow-hidden rounded-full bg-ivory-200", className)}
    >
      <div className={cn("h-full rounded-full transition-[width]", tones[tone])} style={{ width: `${pct}%` }} />
    </div>
  );
}
