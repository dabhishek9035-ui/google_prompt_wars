/**
 * Constraint-aware replanning.
 *
 * When the user changes a core constraint (total budget, guest count or event
 * date), application logic — not the model — recalculates every affected
 * value and produces a plain-language list of what changed and what now needs
 * attention. Completed tasks, recorded expenses and manual edits are never
 * erased; replanning only touches derived values.
 */

import { applyAllocations, computeBudgetSummary } from "./budget";
import { formatMoney } from "./currencies";
import { computeDueDates, isOverdue } from "./timeline";
import { diffInDays } from "./dates";
import { newId } from "./utils";
import { isGuestSensitiveCategory } from "./constants";
import type { ChangeNote, EventPlan } from "./types";

export interface ReplanResult {
  plan: EventPlan;
  notes: ChangeNote[];
}

function note(severity: ChangeNote["severity"], title: string, detail: string): ChangeNote {
  return { id: newId("note"), severity, title, detail };
}

/**
 * Re-plan after the total budget changed. Category percentages are preserved
 * (the user's structure is respected) and planned amounts are recomputed.
 * Recorded expenses and completed tasks are untouched.
 */
export function replanForBudget(plan: EventPlan, newTotalBudgetMinor: number): ReplanResult {
  const oldTotal = plan.brief.totalBudgetMinor;
  if (newTotalBudgetMinor === oldTotal) return { plan, notes: [] };
  if (!Number.isInteger(newTotalBudgetMinor) || newTotalBudgetMinor < 0) {
    return {
      plan,
      notes: [note("warning", "Budget not changed", "Enter a valid non-negative amount.")],
    };
  }

  const delta = newTotalBudgetMinor - oldTotal;
  const pctChange = oldTotal > 0 ? Math.round((delta / oldTotal) * 100) : 0;
  const notes: ChangeNote[] = [
    note(
      "info",
      `Budget ${delta > 0 ? "increased" : "reduced"} to ${formatMoney(newTotalBudgetMinor, plan.brief.currency)}`,
      `${delta > 0 ? "Added" : "Removed"} ${formatMoney(Math.abs(delta), plan.brief.currency)} (${Math.abs(pctChange)}%). Category allocations kept their percentages and were recalculated against the new total.`,
    ),
  ];

  const categories = applyAllocations(newTotalBudgetMinor, plan.categories);

  // Flag categories where actual spending now exceeds the new plan.
  const actualByCategory = new Map<string, number>();
  for (const e of plan.expenses) {
    actualByCategory.set(e.categoryId, (actualByCategory.get(e.categoryId) ?? 0) + e.amountMinor);
  }
  for (const c of categories) {
    const actual = actualByCategory.get(c.id) ?? 0;
    if (actual > c.plannedAmountMinor) {
      notes.push(
        note(
          "critical",
          `“${c.name}” is now over budget`,
          `You have already recorded ${formatMoney(actual, plan.brief.currency)} against a new plan of ${formatMoney(c.plannedAmountMinor, plan.brief.currency)}. Reduce spending, move money between categories, or trim scope.`,
        ),
      );
    }
  }

  // Suggest practical trade-offs on a meaningful cut.
  if (delta < 0 && oldTotal > 0) {
    const cutPct = Math.round((-delta / oldTotal) * 100);
    if (cutPct >= 10) {
      notes.push(
        note(
          "warning",
          `Cutting ${cutPct}% — review the big three first`,
          "Venue, catering and decoration usually offer the most room. Consider trimming the guest list, choosing a weekday or off-season date, or downsizing florals before cutting safety items like contingency or insurance.",
        ),
      );
    }
  }

  const summary = computeBudgetSummary(newTotalBudgetMinor, categories, plan.expenses, plan.brief.guestCount);
  if (summary.unallocatedMinor > 0 && plan.categories.length > 0) {
    notes.push(
      note(
        "info",
        "Unallocated budget remains",
        `${formatMoney(summary.unallocatedMinor, plan.brief.currency)} is not assigned to any category. Use “Rebalance to 100%” in the Budget tab to distribute it.`,
      ),
    );
  }

  return {
    plan: {
      ...plan,
      brief: { ...plan.brief, totalBudgetMinor: newTotalBudgetMinor },
      categories,
      updatedAt: new Date().toISOString(),
    },
    notes,
  };
}

/**
 * Re-plan after the guest count changed. Per-guest metrics are recomputed,
 * guest-sensitive categories are flagged for review (never auto-scaled —
 * not every cost moves linearly with headcount), and budget pressure is
 * assessed.
 */
export function replanForGuests(plan: EventPlan, newGuestCount: number): ReplanResult {
  const oldGuests = plan.brief.guestCount;
  if (newGuestCount === oldGuests) return { plan, notes: [] };
  if (!Number.isInteger(newGuestCount) || newGuestCount < 1 || newGuestCount > 5000) {
    return {
      plan,
      notes: [note("warning", "Guest count not changed", "Enter a whole number between 1 and 5,000.")],
    };
  }

  const notes: ChangeNote[] = [
    note(
      "info",
      `Guest count changed from ${oldGuests} to ${newGuestCount}`,
      `Budget per guest moved from ${formatMoney(Math.round(plan.brief.totalBudgetMinor / Math.max(1, oldGuests)), plan.brief.currency)} to ${formatMoney(Math.round(plan.brief.totalBudgetMinor / newGuestCount), plan.brief.currency)}.`,
    ),
  ];

  if (newGuestCount > oldGuests) {
    const added = newGuestCount - oldGuests;
    const perHeadCategories = plan.categories.filter((c) => isGuestSensitiveCategory(c.name));
    if (perHeadCategories.length > 0) {
      notes.push(
        note(
          "warning",
          `${added} more guests — ${perHeadCategories.length} categor${perHeadCategories.length === 1 ? "y needs" : "ies need"} review`,
          `Guest-driven categories (${perHeadCategories.map((c) => `“${c.name}”`).join(", ")}) will likely cost more. Update their planned amounts or actual quotes, or trim elsewhere. Amounts were not changed automatically.`,
        ),
      );
    }
    const pressure = computeBudgetSummary(
      plan.brief.totalBudgetMinor,
      plan.categories,
      plan.expenses,
      newGuestCount,
    );
    notes.push(
      note(
        "info",
        "Keep an eye on budget pressure",
        `At ${newGuestCount} guests the plan works out to ${formatMoney(pressure.costPerGuestMinor, plan.brief.currency)} per guest across the whole budget. If quotes come in higher, the quickest levers are usually menu simplification, shared platters, and venue capacity checks.`,
      ),
    );
    notes.push(
      note(
        "info",
        "Logistics to recheck",
        "Seating layout, venue capacity, catering quantities, transport seats and return-gift counts all depend on headcount — confirm each vendor's per-head numbers.",
      ),
    );
  } else {
    const freed = oldGuests - newGuestCount;
    notes.push(
      note(
        "info",
        `${freed} fewer guests`,
        "Per-head costs may drop, but watch for vendors with minimum billing (venues, caterers) and flat fees that will not shrink. The savings may be smaller than expected.",
      ),
    );
  }

  return {
    plan: {
      ...plan,
      brief: { ...plan.brief, guestCount: newGuestCount },
      updatedAt: new Date().toISOString(),
    },
    notes,
  };
}

/**
 * Re-plan after the event date changed. All task due dates are recomputed
 * from their relative offsets; the countdown resets. Tasks whose new due
 * date already passed are flagged as overdue (their intended deadlines are
 * preserved, not silently moved).
 */
export function replanForDate(plan: EventPlan, newEventDate: string, today: string): ReplanResult {
  const oldDate = plan.brief.eventDate;
  if (newEventDate === oldDate) return { plan, notes: [] };
  const delta = diffInDays(oldDate, newEventDate);
  if (!Number.isFinite(delta)) {
    return { plan, notes: [note("warning", "Date not changed", "Enter a valid date.")] };
  }

  const notes: ChangeNote[] = [
    note(
      "info",
      "Event date changed",
      `The event moved ${Math.abs(delta)} day${Math.abs(delta) === 1 ? "" : "s"} ${delta > 0 ? "later" : "earlier"}. Every task deadline was recalculated from its planned offset.`,
    ),
  ];

  const tasks = computeDueDates(newEventDate, plan.tasks);
  const newlyOverdue = tasks.filter((t) => t.status !== "done" && isOverdue(t, today));
  if (newlyOverdue.length > 0) {
    notes.push(
      note(
        "critical",
        `${newlyOverdue.length} task${newlyOverdue.length === 1 ? " is" : "s are"} now overdue`,
        `Because the event moved ${delta > 0 ? "later" : "earlier"}, these deadlines fall before today: ${newlyOverdue
          .slice(0, 5)
          .map((t) => `“${t.title}”`)
          .join(", ")}${newlyOverdue.length > 5 ? "…" : ""}. They are marked overdue in the Timeline so you can catch up or reschedule them explicitly.`,
      ),
    );
  }

  const daysUntil = diffInDays(today, newEventDate);
  if (daysUntil >= 0 && daysUntil < 21) {
    notes.push(
      note(
        "warning",
        "Short runway — schedule is compressed",
        `Only ${daysUntil} day${daysUntil === 1 ? "" : "s"} remain. Prioritize venue, catering and invitations first; consider simplified decor and digital invitations.`,
      ),
    );
  }

  return {
    plan: {
      ...plan,
      brief: { ...plan.brief, eventDate: newEventDate },
      tasks,
      updatedAt: new Date().toISOString(),
    },
    notes,
  };
}

/** Apply a budget_reallocation proposal (already user-confirmed in the UI). */
export function applyBudgetReallocation(
  plan: EventPlan,
  weights: { categoryName: string; percent: number }[],
): { plan: EventPlan; notes: ChangeNote[] } {
  const byName = new Map(plan.categories.map((c) => [c.name.toLowerCase(), c]));
  const unknown = weights.filter((w) => !byName.has(w.categoryName.toLowerCase()));
  if (unknown.length > 0) {
    return {
      plan,
      notes: [
        note(
          "warning",
          "Reallocation not applied",
          `The suggestion references categories that don't exist in your plan: ${unknown.map((u) => `“${u.categoryName}”`).join(", ")}.`,
        ),
      ],
    };
  }

  const categories = plan.categories.map((c) => {
    const match = weights.find((w) => w.categoryName.toLowerCase() === c.name.toLowerCase());
    return match ? { ...c, allocationPercent: Math.max(0, Math.round(match.percent)) } : c;
  });

  const total = categories.reduce((a, c) => a + c.allocationPercent, 0);
  if (total > 100) {
    const scale = 100 / total;
    for (const c of categories) c.allocationPercent = Math.floor(c.allocationPercent * scale);
  }
  const rebalanced = applyAllocations(plan.brief.totalBudgetMinor, categories);

  const changed = rebalanced.filter((c) => {
    const before = plan.categories.find((p) => p.id === c.id);
    return before && before.allocationPercent !== c.allocationPercent;
  });

  const notes: ChangeNote[] = [
    note(
      "info",
      "Budget reallocation applied",
      changed.length > 0
        ? `Updated allocations for: ${changed.map((c) => `“${c.name}” → ${c.allocationPercent}%`).join(", ")}. Planned amounts were recalculated. Recorded spending is untouched.`
        : "The suggested allocation matches your current plan — nothing changed.",
    ),
  ];

  return {
    plan: { ...plan, categories: rebalanced, updatedAt: new Date().toISOString() },
    notes,
  };
}
