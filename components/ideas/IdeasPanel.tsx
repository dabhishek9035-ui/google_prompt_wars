"use client";

import { useMemo, useState } from "react";
import { Lightbulb, TrendingDown } from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Card, CardHeader } from "@/components/ui/Card";
import { usePlan } from "@/components/providers/PlanProvider";
import { cn } from "@/lib/utils";
import type { CostImpact } from "@/lib/types";

const IMPACT_TONE: Record<CostImpact, BadgeTone> = {
  low: "success",
  medium: "warning",
  high: "danger",
};

const IMPACT_LABEL: Record<CostImpact, string> = {
  low: "Low cost",
  medium: "Medium cost",
  high: "High cost",
};

export function IdeasPanel() {
  const { plan } = usePlan();
  const [filter, setFilter] = useState<string>("all");

  const categories = useMemo(
    () => Array.from(new Set(plan.ideas.map((i) => i.category))).sort(),
    [plan.ideas],
  );
  const visible = filter === "all" ? plan.ideas : plan.ideas.filter((i) => i.category === filter);

  return (
    <Card>
      <CardHeader
        title="Personalized ideas"
        subtitle="Each idea explains why it fits your event — and shows a lower-cost alternative where one exists."
        icon={<Lightbulb aria-hidden className="h-5 w-5" />}
      />
      <div className="flex flex-wrap gap-2 px-5 py-3.5" role="group" aria-label="Filter ideas by category">
        <button
          type="button"
          aria-pressed={filter === "all"}
          onClick={() => setFilter("all")}
          className={cn(
            "rounded-full border px-3 py-1.5 text-sm",
            filter === "all"
              ? "border-plum-800 bg-plum-900 text-ivory-50"
              : "border-ivory-300 bg-white text-plum-700 hover:border-plum-300",
          )}
        >
          All
        </button>
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={filter === c}
            onClick={() => setFilter(c)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm",
              filter === c
                ? "border-plum-800 bg-plum-900 text-ivory-50"
                : "border-ivory-300 bg-white text-plum-700 hover:border-plum-300",
            )}
          >
            {c}
          </button>
        ))}
      </div>

      <ul className="grid gap-4 p-5 sm:grid-cols-2">
        {visible.length === 0 && (
          <li className="col-span-full py-6 text-center text-sm text-plum-500">No ideas in this category.</li>
        )}
        {visible.map((idea) => (
          <li key={idea.id} className="flex flex-col rounded-xl border border-ivory-200 p-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-medium text-plum-900">{idea.title}</h3>
              <Badge tone={IMPACT_TONE[idea.costImpact]}>{IMPACT_LABEL[idea.costImpact]}</Badge>
            </div>
            <Badge tone="neutral" className="mt-1.5 self-start">
              {idea.category}
            </Badge>
            <p className="mt-2 text-sm leading-relaxed text-plum-700">{idea.explanation}</p>
            {idea.lowerCostAlternative && (
              <p className="mt-3 flex items-start gap-2 rounded-lg bg-sage-50 px-3 py-2 text-sm text-sage-700">
                <TrendingDown aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  <strong>Lower-cost alternative:</strong> {idea.lowerCostAlternative}
                </span>
              </p>
            )}
          </li>
        ))}
      </ul>

      <p className="border-t border-ivory-200 px-5 py-3 text-xs text-plum-500">
        Ideas are directional suggestions, not vendor offers or verified prices. Cost impact is relative
        (low / medium / high) by design — confirm real quotes before committing.
      </p>
    </Card>
  );
}
