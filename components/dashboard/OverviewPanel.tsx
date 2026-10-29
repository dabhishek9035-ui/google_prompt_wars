"use client";

import { useMemo } from "react";
import { CalendarClock, ClipboardList, ShieldAlert, Sparkles, Users, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardHeader } from "@/components/ui/Card";
import { Progress } from "@/components/ui/Progress";
import { usePlan } from "@/components/providers/PlanProvider";
import { computeBudgetSummary } from "@/lib/budget";
import { computeNextActions, computePlanHealth } from "@/lib/planner/health";
import { formatMoney } from "@/lib/currencies";
import { diffInDays, formatDisplayDate } from "@/lib/dates";

export function OverviewPanel() {
  const { plan, today } = usePlan();
  const t = today ?? plan.brief.eventDate; // stable fallback before mount

  const summary = useMemo(
    () => computeBudgetSummary(plan.brief.totalBudgetMinor, plan.categories, plan.expenses, plan.brief.guestCount),
    [plan],
  );

  const health = useMemo(() => computePlanHealth(plan, t), [plan, t]);
  const nextActions = useMemo(() => computeNextActions(plan, t), [plan, t]);

  const doneTasks = plan.tasks.filter((task) => task.status === "done").length;
  const overdueCount = plan.tasks.filter((task) => task.status !== "done" && t > task.dueDate).length;
  const openVendors = plan.vendors.filter((v) => v.status !== "booked" && v.status !== "declined").length;
  const daysLeft = diffInDays(t, plan.brief.eventDate);

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {/* Countdown + budget snapshot */}
      <div className="grid gap-5 sm:grid-cols-2 lg:col-span-3 lg:grid-cols-4">
        <Card className="p-5">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-plum-500">
            <CalendarClock aria-hidden className="h-4 w-4" /> Countdown
          </p>
          <p className="mt-2 font-serif text-3xl font-semibold text-plum-950">
            {daysLeft < 0 ? "Done" : daysLeft === 0 ? "Today!" : `${daysLeft}`}
          </p>
          <p className="text-sm text-plum-500">
            {daysLeft < 0 ? "This event has passed" : daysLeft === 0 ? "It's event day" : `days · ${formatDisplayDate(plan.brief.eventDate)}`}
          </p>
        </Card>

        <Card className="p-5">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-plum-500">
            <Wallet aria-hidden className="h-4 w-4" /> Budget
          </p>
          <p className="mt-2 font-serif text-2xl font-semibold text-plum-950">
            {formatMoney(summary.remainingMinor, plan.brief.currency)}
          </p>
          <p className="text-sm text-plum-500">remaining of {formatMoney(plan.brief.totalBudgetMinor, plan.brief.currency)}</p>
          <Progress
            className="mt-3"
            label="Spent share of total budget"
            value={summary.actualTotalMinor}
            max={plan.brief.totalBudgetMinor}
            tone={summary.overBudgetMinor > 0 ? "wine" : "plum"}
          />
          <p className="mt-1.5 text-xs text-plum-500">
            {formatMoney(summary.actualTotalMinor, plan.brief.currency)} recorded ·{" "}
            {formatMoney(summary.costPerGuestMinor, plan.brief.currency)}/guest
          </p>
        </Card>

        <Card className="p-5">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-plum-500">
            <ClipboardList aria-hidden className="h-4 w-4" /> Tasks
          </p>
          <p className="mt-2 font-serif text-3xl font-semibold text-plum-950">
            {doneTasks}/{plan.tasks.length}
          </p>
          <p className="text-sm text-plum-500">completed{overdueCount > 0 ? ` · ${overdueCount} overdue` : ""}</p>
          <Progress
            className="mt-3"
            label="Task completion"
            value={doneTasks}
            max={Math.max(1, plan.tasks.length)}
            tone="sage"
          />
        </Card>

        <Card className="p-5">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-plum-500">
            <Users aria-hidden className="h-4 w-4" /> Vendors
          </p>
          <p className="mt-2 font-serif text-3xl font-semibold text-plum-950">
            {plan.vendors.filter((v) => v.status === "booked").length}/{plan.vendors.length}
          </p>
          <p className="text-sm text-plum-500">booked · {openVendors} open decisions</p>
        </Card>
      </div>

      {/* Next actions */}
      <Card className="lg:col-span-2">
        <CardHeader
          title="Recommended next actions"
          subtitle="Derived from overdue work, the coming week, and the plan"
          icon={<Sparkles aria-hidden className="h-5 w-5" />}
        />
        <ul className="divide-y divide-ivory-200">
          {nextActions.length === 0 && (
            <li className="px-5 py-4 text-sm text-plum-500">Nothing urgent — add tasks in the Timeline.</li>
          )}
          {nextActions.map((action, i) => (
            <li key={`${i}-${action}`} className="flex items-start gap-3 px-5 py-3 text-sm text-plum-800">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-plum-50 text-xs font-semibold text-plum-700">
                {i + 1}
              </span>
              {action}
            </li>
          ))}
        </ul>
      </Card>

      {/* Plan health */}
      <Card>
        <CardHeader
          title="Plan health"
          subtitle="Automatic checks across budget, tasks and vendors"
          icon={<ShieldAlert aria-hidden className="h-5 w-5" />}
        />
        {health.length === 0 ? (
          <p className="px-5 py-4 text-sm text-sage-700">
            All checks pass — spending is within budget and nothing is overdue.
          </p>
        ) : (
          <ul className="divide-y divide-ivory-200">
            {health.map((w, i) => (
              <li key={`${i}-${w.title}`} className="px-5 py-3">
                <Badge tone={w.severity === "critical" ? "danger" : w.severity === "warning" ? "warning" : "neutral"}>
                  {w.severity}
                </Badge>
                <p className="mt-1.5 text-sm font-medium text-plum-900">{w.title}</p>
                <p className="mt-0.5 text-sm text-plum-600">{w.detail}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Assumptions */}
      <Card className="lg:col-span-2">
        <CardHeader title="Assumptions behind this plan" subtitle="What the plan is guessing — verify with real quotes" />
        <ul className="list-disc space-y-1.5 px-9 py-4 text-sm leading-relaxed text-plum-700">
          {plan.assumptions.map((a, i) => (
            <li key={i}>{a}</li>
          ))}
        </ul>
      </Card>

      {/* Risks */}
      <Card>
        <CardHeader title="Risks & contingencies" subtitle="What could go wrong, and the plan for it" />
        <ul className="divide-y divide-ivory-200">
          {plan.risks.map((risk) => (
            <li key={risk.id} className="px-5 py-3">
              <p className="text-sm font-medium text-plum-900">{risk.risk}</p>
              <p className="mt-0.5 text-sm text-plum-600">{risk.mitigation}</p>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
