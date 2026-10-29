import { describe, expect, it } from "vitest";
import {
  applyBudgetReallocation,
  replanForBudget,
  replanForDate,
  replanForGuests,
} from "@/lib/replanning";
import { buildSamplePlan } from "@/lib/sample-plan";
import type { EventPlan } from "@/lib/types";

const TODAY = "2026-10-29";

function samplePlan(): EventPlan {
  const plan = buildSamplePlan(TODAY);
  return {
    ...plan,
    expenses: [
      { id: "e1", label: "Venue advance", amountMinor: 300_000, categoryId: plan.categories[0].id },
    ],
    tasks: plan.tasks.map((t, i) => (i === 0 ? { ...t, status: "done" as const } : t)),
  };
}

describe("replanForBudget", () => {
  it("rescales planned amounts and preserves weights", () => {
    const before = samplePlan();
    const newTotal = before.brief.totalBudgetMinor + 1_000_000;
    const { plan, notes } = replanForBudget(before, newTotal);
    expect(plan.brief.totalBudgetMinor).toBe(newTotal);
    const sum = plan.categories.reduce((a, c) => a + c.plannedAmountMinor, 0);
    expect(sum).toBe(newTotal);
    for (const c of plan.categories) {
      const prev = before.categories.find((p) => p.id === c.id);
      expect(c.allocationPercent).toBe(prev?.allocationPercent);
    }
    expect(notes.some((n) => n.severity === "info" && /increased/i.test(n.title))).toBe(true);
  });

  it("never erases expenses, tasks or their status", () => {
    const before = samplePlan();
    const { plan } = replanForBudget(before, 100_000);
    expect(plan.expenses).toEqual(before.expenses);
    expect(plan.tasks.find((t) => t.status === "done")).toBeDefined();
    expect(plan.tasks.length).toBe(before.tasks.length);
  });

  it("flags categories whose actual spend exceeds the new plan after a cut", () => {
    const before = samplePlan();
    const tiny = 1_000; // ₹10
    const { plan, notes } = replanForBudget(before, tiny);
    expect(plan.categories.some((c) => c.plannedAmountMinor < 300_000)).toBe(true);
    expect(notes.some((n) => n.severity === "critical" && /over budget/i.test(n.title))).toBe(true);
  });

  it("is a no-op with an explanatory note for invalid input", () => {
    const before = samplePlan();
    const { plan, notes } = replanForBudget(before, -5);
    expect(plan).toBe(before);
    expect(notes.some((n) => /not changed/i.test(n.title))).toBe(true);
  });

  it("returns no notes when nothing changed", () => {
    const before = samplePlan();
    const { notes } = replanForBudget(before, before.brief.totalBudgetMinor);
    expect(notes).toEqual([]);
  });
});

describe("replanForGuests", () => {
  it("does not auto-scale any planned amounts", () => {
    const before = samplePlan();
    const { plan } = replanForGuests(before, 120);
    expect(plan.categories).toEqual(before.categories);
  });

  it("flags guest-sensitive categories for review on an increase", () => {
    const before = samplePlan();
    const { notes } = replanForGuests(before, before.brief.guestCount + 40);
    expect(notes.some((n) => /review/i.test(n.title))).toBe(true);
    expect(notes.some((n) => /per guest/i.test(n.detail))).toBe(true);
  });

  it("rejects invalid counts without changing the plan", () => {
    const before = samplePlan();
    const { plan, notes } = replanForGuests(before, 0);
    expect(plan).toBe(before);
    expect(notes.some((n) => /not changed/i.test(n.title))).toBe(true);
  });
});

describe("replanForDate", () => {
  it("recomputes all task due dates from relative offsets", () => {
    const before = samplePlan();
    const newDate = "2026-12-20";
    const { plan } = replanForDate(before, newDate, TODAY);
    for (const task of plan.tasks) {
      const expected = new Date(
        Date.parse(`${newDate}T00:00:00Z`) - task.dueDaysBefore * 86_400_000,
      )
        .toISOString()
        .slice(0, 10);
      expect(task.dueDate).toBe(expected);
    }
  });

  it("flags tasks that become overdue when the event moves earlier", () => {
    const before = samplePlan();
    const earlier = "2026-10-30"; // tomorrow — most tasks land in the past
    const { notes } = replanForDate(before, earlier, TODAY);
    expect(notes.some((n) => n.severity === "critical" && /overdue/i.test(n.title))).toBe(true);
  });

  it("warns about a compressed runway for near-term events", () => {
    const before = samplePlan();
    const { notes } = replanForDate(before, "2026-11-05", TODAY);
    expect(notes.some((n) => /compressed/i.test(n.title))).toBe(true);
  });
});

describe("applyBudgetReallocation", () => {
  it("applies new weights and recalculates amounts", () => {
    const before = samplePlan();
    // Reversed weights still sum to 100 but assign different shares.
    const weights = before.categories
      .map((c) => ({ categoryName: c.name, percent: c.allocationPercent }))
      .reverse();
    const { plan, notes } = applyBudgetReallocation(before, weights);
    const sum = plan.categories.reduce((a, c) => a + c.plannedAmountMinor, 0);
    expect(sum).toBe(before.brief.totalBudgetMinor);
    expect(notes.some((n) => /applied/i.test(n.title))).toBe(true);
  });

  it("refuses proposals referencing unknown categories", () => {
    const before = samplePlan();
    const { plan, notes } = applyBudgetReallocation(before, [
      { categoryName: "Unicorn Rental", percent: 50 },
    ]);
    expect(plan).toBe(before);
    expect(notes.some((n) => /not applied/i.test(n.title))).toBe(true);
  });
});
