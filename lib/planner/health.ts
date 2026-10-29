/**
 * Deterministic "plan health" checks shown on the Overview panel.
 * Pure functions over the plan — no model involvement.
 */

import { computeBudgetSummary } from "../budget";
import { diffInDays } from "../dates";
import { validateDependencies } from "../timeline";
import type { ChangeNote, EventPlan } from "../types";

const CRITICAL_VENDOR_KEYWORDS = ["venue", "catering", "photography", "photo"];

export interface HealthWarning {
  severity: "critical" | "warning" | "info";
  title: string;
  detail: string;
}

export function computePlanHealth(plan: EventPlan, today: string): HealthWarning[] {
  const warnings: HealthWarning[] = [];
  const summary = computeBudgetSummary(
    plan.brief.totalBudgetMinor,
    plan.categories,
    plan.expenses,
    plan.brief.guestCount,
  );

  if (summary.overBudgetMinor > 0) {
    warnings.push({
      severity: "critical",
      title: "Spending is over the total budget",
      detail: "Recorded expenses exceed the total budget. Trim scope or move the remaining plan around.",
    });
  }
  if (summary.plannedOverTotal) {
    warnings.push({
      severity: "warning",
      title: "Planned allocations exceed the budget",
      detail: "Category percentages add up to more than 100%. Use “Rebalance to 100%” in the Budget tab.",
    });
  }
  for (const c of summary.perCategory) {
    if (c.isOverActual) {
      warnings.push({
        severity: "warning",
        title: `“${c.category.name}” spending is over its plan`,
        detail: `Recorded spending is above the planned allocation for this category.`,
      });
    }
  }
  const overdue = plan.tasks.filter((t) => t.status !== "done" && diffInDays(today, t.dueDate) < 0);
  if (overdue.length > 0) {
    warnings.push({
      severity: overdue.length > 3 ? "critical" : "warning",
      title: `${overdue.length} task${overdue.length === 1 ? " is" : "s are"} overdue`,
      detail: `Oldest: “${overdue.map((t) => t.title).sort()[0]}”. Catch up or reschedule explicitly in the Timeline.`,
    });
  }
  const depProblems = validateDependencies(plan.tasks);
  for (const problem of depProblems) {
    warnings.push({ severity: "warning", title: "Timeline dependency issue", detail: problem });
  }
  const hasContingency = plan.categories.some((c) => c.isContingency);
  if (!hasContingency && plan.brief.totalBudgetMinor > 0) {
    warnings.push({
      severity: "info",
      title: "No contingency reserve",
      detail: "Plans without a reserve are fragile — consider adding a 5-10% contingency category.",
    });
  }
  const daysUntil = diffInDays(today, plan.brief.eventDate);
  if (daysUntil >= 0 && daysUntil <= 45) {
    const unbookedCritical = plan.vendors.filter(
      (v) =>
        v.status !== "booked" &&
        v.status !== "declined" &&
        CRITICAL_VENDOR_KEYWORDS.some((k) => v.serviceType.toLowerCase().includes(k)),
    );
    if (unbookedCritical.length > 0) {
      warnings.push({
        severity: daysUntil <= 21 ? "critical" : "warning",
        title: `${unbookedCritical.length} critical vendor${unbookedCritical.length === 1 ? "" : "s"} not booked`,
        detail: `With ${daysUntil} days to go, book: ${unbookedCritical.map((v) => v.serviceType).join(", ")}.`,
      });
    }
  }
  return warnings;
}

/** Highest-priority next actions: overdue tasks, then plan-provided actions, then upcoming week. */
export function computeNextActions(plan: EventPlan, today: string, max = 4): string[] {
  const actions: string[] = [];
  const overdue = plan.tasks
    .filter((t) => t.status !== "done" && diffInDays(today, t.dueDate) < 0)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  for (const t of overdue.slice(0, 2)) {
    actions.push(`Overdue: ${t.title} — catch up or reschedule.`);
  }
  const thisWeek = plan.tasks
    .filter((t) => {
      if (t.status === "done") return false;
      const delta = diffInDays(today, t.dueDate);
      return delta >= 0 && delta <= 7;
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  for (const t of thisWeek.slice(0, 2)) {
    actions.push(`This week: ${t.title} (due ${t.dueDate}).`);
  }
  for (const action of plan.nextActions) {
    if (actions.length >= max) break;
    actions.push(action);
  }
  return actions.slice(0, max);
}

export function summarizeChangeNotes(notes: ChangeNote[]): HealthWarning[] {
  return notes.map((n) => ({ severity: n.severity, title: n.title, detail: n.detail }));
}
