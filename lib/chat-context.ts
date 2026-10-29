/**
 * Build the compact, size-capped plan snapshot sent to the chat API.
 * Pure and testable — keeps chat payloads small and the validation surface tight.
 */

import { computeBudgetSummary } from "./budget";
import { diffInDays } from "./dates";
import { isOverdue } from "./timeline";
import { truncate } from "./utils";
import type { ChatPlanContext, EventPlan } from "./types";

const MAX_TASKS_IN_CONTEXT = 40;

export function buildChatContext(plan: EventPlan, today: string): ChatPlanContext {
  const summary = computeBudgetSummary(
    plan.brief.totalBudgetMinor,
    plan.categories,
    plan.expenses,
    plan.brief.guestCount,
  );

  const sortedTasks = [...plan.tasks]
    .filter((t) => t.status !== "done")
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const openTasks = sortedTasks.length > 0 ? sortedTasks : plan.tasks.slice(0, MAX_TASKS_IN_CONTEXT);

  return {
    brief: {
      name: truncate(plan.brief.name, 120),
      type: plan.brief.type,
      eventDate: plan.brief.eventDate,
      city: truncate(plan.brief.city, 80),
      venueType: plan.brief.venueType,
      guestCount: plan.brief.guestCount,
      totalBudgetMinor: plan.brief.totalBudgetMinor,
      currency: plan.brief.currency,
      style: truncate(plan.brief.style, 300),
      priorities: plan.brief.priorities.slice(0, 10),
    },
    budget: {
      plannedTotalMinor: summary.plannedTotalMinor,
      actualTotalMinor: summary.actualTotalMinor,
      unallocatedMinor: summary.unallocatedMinor,
      categories: plan.categories.slice(0, 25).map((c) => ({
        name: truncate(c.name, 80),
        allocationPercent: c.allocationPercent,
        plannedAmountMinor: c.plannedAmountMinor,
        actualSpentMinor: plan.expenses
          .filter((e) => e.categoryId === c.id)
          .reduce((a, e) => a + e.amountMinor, 0),
      })),
    },
    tasks: openTasks.slice(0, MAX_TASKS_IN_CONTEXT).map((t) => ({
      title: truncate(t.title, 160),
      dueDate: t.dueDate,
      dueDaysBefore: t.dueDaysBefore,
      priority: t.priority,
      status: t.status,
      isOverdue: isOverdue(t, today),
    })),
    vendors: plan.vendors.slice(0, 25).map((v) => ({
      serviceType: truncate(v.serviceType, 80),
      status: v.status,
      quotedAmountMinor: v.quotedAmountMinor,
    })),
    risks: plan.risks.slice(0, 10).map((r) => ({
      risk: truncate(r.risk, 300),
      mitigation: truncate(r.mitigation, 600),
    })),
    ideas: plan.ideas.slice(0, 12).map((i) => ({
      category: truncate(i.category, 60),
      title: truncate(i.title, 160),
    })),
  };
}

/** Days until the event; negative when past. */
export function daysUntil(eventDate: string, today: string): number {
  return diffInDays(today, eventDate);
}
