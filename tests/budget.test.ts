import { describe, expect, it } from "vitest";
import {
  allocateAmounts,
  applyAllocations,
  BudgetError,
  computeBudgetSummary,
  guestChangeReviewCategories,
  normalizeWeightsTo100,
} from "@/lib/budget";
import type { BudgetCategory, Expense } from "@/lib/types";

describe("normalizeWeightsTo100", () => {
  it("normalizes arbitrary weights to integers summing to exactly 100", () => {
    expect(normalizeWeightsTo100([1, 1, 1])).toEqual([34, 33, 33]);
    expect(normalizeWeightsTo100([28, 30, 12, 10, 8, 4, 2, 3, 3]).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it("handles weights already expressed as percentages", () => {
    expect(normalizeWeightsTo100([50, 50])).toEqual([50, 50]);
  });

  it("scales zero-weight entries to zero without crashing", () => {
    expect(normalizeWeightsTo100([0, 10, 10])).toEqual([0, 50, 50]);
  });

  it("rejects negative weights", () => {
    expect(() => normalizeWeightsTo100([10, -1])).toThrow(BudgetError);
  });

  it("rejects non-finite weights", () => {
    expect(() => normalizeWeightsTo100([10, Number.NaN])).toThrow(BudgetError);
    expect(() => normalizeWeightsTo100([10, Number.POSITIVE_INFINITY])).toThrow(BudgetError);
  });

  it("rejects empty or all-zero weight lists", () => {
    expect(() => normalizeWeightsTo100([])).toThrow(BudgetError);
    expect(() => normalizeWeightsTo100([0, 0, 0])).toThrow(BudgetError);
  });
});

describe("allocateAmounts", () => {
  it("reconciles allocations to the exact total (largest remainder)", () => {
    // 40000.00 INR = 4,000,000 paise across thirds.
    const result = allocateAmounts(4_000_000, [34, 34, 32]);
    expect(result.reduce((a, b) => a + b, 0)).toBe(4_000_000);
  });

  it("reconciles for totals that do not divide evenly", () => {
    const total = 999_999;
    const result = allocateAmounts(total, [34, 33, 33]);
    expect(result.reduce((a, b) => a + b, 0)).toBe(total);
    // Floor shares: [339999, 329999, 329999]; the 2 units of rounding dust go
    // to the two tied largest fractional parts (0.67), not the 0.66.
    expect(result[0]).toBe(339_999);
    expect(result[1] + result[2]).toBe(660_000);
  });

  it("returns zeros for a zero total", () => {
    expect(allocateAmounts(0, [50, 50])).toEqual([0, 0]);
  });

  it("rejects negative totals and negative percentages", () => {
    expect(() => allocateAmounts(-1, [50, 50])).toThrow(BudgetError);
    expect(() => allocateAmounts(100, [-5, 105])).toThrow(BudgetError);
  });

  it("never allocates more than the total when percents sum to 100", () => {
    const total = 123_457;
    const result = allocateAmounts(total, [33, 33, 34]);
    expect(result.reduce((a, b) => a + b, 0)).toBe(total);
  });
});

describe("applyAllocations", () => {
  it("recomputes plannedAmountMinor from percentages", () => {
    const categories = [
      { allocationPercent: 60, name: "A" },
      { allocationPercent: 40, name: "B" },
    ];
    const result = applyAllocations(1_000_000, categories);
    expect(result[0].plannedAmountMinor).toBe(600_000);
    expect(result[1].plannedAmountMinor).toBe(400_000);
  });
});

describe("computeBudgetSummary", () => {
  const categories: BudgetCategory[] = [
    { id: "c1", name: "Catering", allocationPercent: 60, plannedAmountMinor: 600_000, rationale: "", isContingency: false },
    { id: "c2", name: "Decor", allocationPercent: 40, plannedAmountMinor: 400_000, rationale: "", isContingency: false },
  ];

  const expenses: Expense[] = [
    { id: "e1", label: "Deposit", amountMinor: 550_000, categoryId: "c1" },
    { id: "e2", label: "Flowers", amountMinor: 420_000, categoryId: "c2" },
  ];

  it("keeps planned and actual figures distinct", () => {
    const summary = computeBudgetSummary(1_000_000, categories, expenses, 100);
    expect(summary.plannedTotalMinor).toBe(1_000_000);
    expect(summary.actualTotalMinor).toBe(970_000);
    expect(summary.remainingMinor).toBe(30_000);
  });

  it("flags over-budget totals and categories correctly", () => {
    const over: Expense[] = [{ id: "e3", label: "Extra", amountMinor: 100_000, categoryId: "c1" }];
    const summary = computeBudgetSummary(1_000_000, categories, [...expenses, ...over], 100);
    expect(summary.overBudgetMinor).toBe(70_000);
    expect(summary.perCategory[0].isOverActual).toBe(true); // 650k vs 600k plan
    expect(summary.perCategory[1].isOverActual).toBe(true); // 420k vs 400k plan
  });

  it("computes cost per guest in minor units", () => {
    const summary = computeBudgetSummary(4_000_000, categories, [], 80);
    expect(summary.costPerGuestMinor).toBe(50_000);
  });

  it("returns zero cost per guest for zero guests", () => {
    const summary = computeBudgetSummary(4_000_000, categories, [], 0);
    expect(summary.costPerGuestMinor).toBe(0);
  });

  it("reports unallocated budget when percentages sum below 100", () => {
    const partial: BudgetCategory[] = [
      { ...categories[0], allocationPercent: 50, plannedAmountMinor: 500_000 },
    ];
    const summary = computeBudgetSummary(1_000_000, partial, [], 100);
    expect(summary.unallocatedMinor).toBe(500_000);
  });
});

describe("guestChangeReviewCategories", () => {
  it("flags guest-sensitive categories only", () => {
    const cats: BudgetCategory[] = [
      { id: "1", name: "Catering & beverages", allocationPercent: 30, plannedAmountMinor: 0, rationale: "", isContingency: false },
      { id: "2", name: "Photography", allocationPercent: 10, plannedAmountMinor: 0, rationale: "", isContingency: false },
      { id: "3", name: "Return gifts", allocationPercent: 5, plannedAmountMinor: 0, rationale: "", isContingency: false },
    ];
    const names = guestChangeReviewCategories(cats).map((c) => c.name);
    expect(names).toEqual(["Catering & beverages", "Return gifts"]);
  });
});
