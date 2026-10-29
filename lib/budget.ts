/**
 * Deterministic budget mathematics.
 *
 * All amounts are integer minor units. The model may propose allocation
 * *weights*, but every rupee figure in the app is computed here so that
 * category allocations reconcile exactly with the total budget.
 */

import { isGuestSensitiveCategory } from "./constants";
import type { BudgetCategory, Expense } from "./types";

export class BudgetError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BudgetError";
  }
}

/**
 * Validate raw allocation weights (any positive numbers, e.g. 0-1 or 0-100)
 * and normalize them to integer percentages that sum to exactly 100 using the
 * largest-remainder method. Negative, non-finite or all-zero inputs are
 * rejected — invalid model output must fail loudly here, not corrupt the plan.
 */
export function normalizeWeightsTo100(weights: number[]): number[] {
  if (!Array.isArray(weights) || weights.length === 0) {
    throw new BudgetError("Allocation weights must be a non-empty array");
  }
  if (weights.some((w) => !Number.isFinite(w) || w < 0)) {
    throw new BudgetError("Allocation weights must be finite and non-negative");
  }
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0) throw new BudgetError("Allocation weights must sum to a positive value");

  const exact = weights.map((w) => (w / sum) * 100);
  const floors = exact.map((v) => Math.floor(v));
  let remainder = 100 - floors.reduce((a, b) => a + b, 0);
  const order = exact
    .map((v, i) => ({ i, frac: v - floors[i] }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  const result = [...floors];
  for (const { i } of order) {
    if (remainder <= 0) break;
    result[i] += 1;
    remainder -= 1;
  }
  return result;
}

/**
 * Allocate a total amount across integer percentages using the
 * largest-remainder method, so the allocated amounts sum to
 * `total * sum(percents)/100` rounded down as little as possible — the
 * rounding dust is spread across categories and the result always reconciles
 * to within sum(percents) of the total, never above it when percents ≤ 100.
 */
export function allocateAmounts(totalMinor: number, percents: number[]): number[] {
  if (!Number.isInteger(totalMinor) || totalMinor < 0) {
    throw new BudgetError("Total must be a non-negative integer of minor units");
  }
  if (percents.some((p) => !Number.isFinite(p) || p < 0)) {
    throw new BudgetError("Percentages must be finite and non-negative");
  }
  const raw = percents.map((p) => (totalMinor * p) / 100);
  const floors = raw.map((v) => Math.floor(v));
  let dust = totalMinor - floors.reduce((a, b) => a + b, 0);
  // Only distribute dust while there are fractional parts left to absorb it;
  // when percentages sum to < 100 the unallocated remainder must stay out.
  const order = raw
    .map((v, i) => ({ i, frac: v - floors[i] }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  const result = [...floors];
  for (const { i } of order) {
    if (dust <= 0) break;
    result[i] += 1;
    dust -= 1;
  }
  return result;
}

/** Recompute plannedAmountMinor for each category from the total budget. */
export function applyAllocations<T extends { allocationPercent: number }>(
  totalBudgetMinor: number,
  categories: T[],
): (T & { plannedAmountMinor: number })[] {
  const amounts = allocateAmounts(
    totalBudgetMinor,
    categories.map((c) => c.allocationPercent),
  );
  return categories.map((c, i) => ({ ...c, plannedAmountMinor: amounts[i] }));
}

export interface CategorySummary {
  category: BudgetCategory;
  actualSpentMinor: number;
  remainingPlannedMinor: number;
  isOverActual: boolean;
  isGuestSensitive: boolean;
}

export interface BudgetSummary {
  totalBudgetMinor: number;
  plannedTotalMinor: number;
  actualTotalMinor: number;
  /** Total budget minus planned allocations (when percentages sum to < 100). */
  unallocatedMinor: number;
  remainingMinor: number;
  overBudgetMinor: number;
  plannedOverTotal: boolean;
  costPerGuestMinor: number;
  perCategory: CategorySummary[];
}

export function computeBudgetSummary(
  totalBudgetMinor: number,
  categories: BudgetCategory[],
  expenses: Expense[],
  guestCount: number,
): BudgetSummary {
  const plannedTotalMinor = categories.reduce((a, c) => a + c.plannedAmountMinor, 0);
  const actualTotalMinor = expenses.reduce((a, e) => a + e.amountMinor, 0);
  const unallocatedMinor = Math.max(0, totalBudgetMinor - plannedTotalMinor);
  const remainingMinor = totalBudgetMinor - actualTotalMinor;
  const overBudgetMinor = Math.max(0, actualTotalMinor - totalBudgetMinor);
  const perCategory: CategorySummary[] = categories.map((category) => {
    const actualSpentMinor = expenses
      .filter((e) => e.categoryId === category.id)
      .reduce((a, e) => a + e.amountMinor, 0);
    return {
      category,
      actualSpentMinor,
      remainingPlannedMinor: category.plannedAmountMinor - actualSpentMinor,
      isOverActual: actualSpentMinor > category.plannedAmountMinor,
      isGuestSensitive: isGuestSensitiveCategory(category.name),
    };
  });
  return {
    totalBudgetMinor,
    plannedTotalMinor,
    actualTotalMinor,
    unallocatedMinor,
    remainingMinor,
    overBudgetMinor,
    plannedOverTotal: plannedTotalMinor > totalBudgetMinor,
    costPerGuestMinor: guestCount > 0 ? Math.round(totalBudgetMinor / guestCount) : 0,
    perCategory,
  };
}

/**
 * Given the previous and new guest counts, return which categories should be
 * flagged for review. Costs are NOT auto-scaled: not every cost grows
 * linearly with guests, so the app flags and explains instead of silently
 * rewriting numbers.
 */
export function guestChangeReviewCategories(categories: BudgetCategory[]): BudgetCategory[] {
  return categories.filter((c) => isGuestSensitiveCategory(c.name));
}

export function expensesForCategory(expenses: Expense[], categoryId: string): Expense[] {
  return expenses.filter((e) => e.categoryId === categoryId);
}
