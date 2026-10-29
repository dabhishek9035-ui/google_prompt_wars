import { cn } from "@/lib/utils";

export type BadgeTone =
  | "neutral"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "gold"
  | "sage";

const TONES: Record<BadgeTone, string> = {
  neutral: "bg-ivory-100 text-plum-700 border-ivory-300",
  success: "bg-sage-100 text-sage-700 border-sage-200",
  warning: "bg-gold-100 text-gold-700 border-gold-100",
  danger: "bg-wine-100 text-wine-700 border-wine-100",
  info: "bg-plum-50 text-plum-700 border-plum-100",
  gold: "bg-gold-50 text-gold-700 border-gold-100",
  sage: "bg-sage-50 text-sage-700 border-sage-100",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
