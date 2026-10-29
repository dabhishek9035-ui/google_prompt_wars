"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { AlertTriangle, Plus, Trash2, TrendingDown, Users } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Input, Select } from "@/components/ui/Field";
import { usePlan } from "@/components/providers/PlanProvider";
import { computeBudgetSummary } from "@/lib/budget";
import { formatMoney, getCurrency, majorToMinor, minorToMajor } from "@/lib/currencies";

const BudgetChart = dynamic(() => import("@/components/budget/BudgetChart"), {
  ssr: false,
  loading: () => <p className="px-5 py-8 text-center text-sm text-plum-400">Loading chart…</p>,
});

export function BudgetPanel() {
  const {
    plan,
    setTotalBudget,
    setCategoryPercent,
    renameCategory,
    addCategory,
    removeCategory,
    rebalanceTo100,
    addExpense,
    deleteExpense,
  } = usePlan();

  const currency = plan.brief.currency;
  const summary = useMemo(
    () => computeBudgetSummary(plan.brief.totalBudgetMinor, plan.categories, plan.expenses, plan.brief.guestCount),
    [plan],
  );

  const [editingTotal, setEditingTotal] = useState(false);
  const [totalDraft, setTotalDraft] = useState(String(minorToMajor(plan.brief.totalBudgetMinor, currency)));
  const [newCategoryName, setNewCategoryName] = useState("");
  const [expense, setExpense] = useState({ categoryId: "", label: "", amount: "", date: "" });

  const percentSum = plan.categories.reduce((a, c) => a + c.allocationPercent, 0);
  const overCategories = summary.perCategory.filter((p) => p.isOverActual);

  const commitTotal = () => {
    const value = Number(totalDraft);
    if (Number.isFinite(value) && value >= 0) {
      setTotalBudget(majorToMinor(value, currency));
    }
    setEditingTotal(false);
  };

  const submitExpense = () => {
    const amount = Number(expense.amount);
    const categoryId = expense.categoryId || plan.categories[0]?.id;
    if (!categoryId || !expense.label.trim() || !Number.isFinite(amount) || amount <= 0) return;
    addExpense(expense.label.trim(), majorToMinor(amount, currency), categoryId, expense.date || undefined);
    setExpense({ categoryId: "", label: "", amount: "", date: "" });
  };

  const categoryById = (id: string) => plan.categories.find((c) => c.id === id);

  return (
    <div className="grid gap-5">
      {/* Summary strip */}
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-plum-500">Total budget</p>
            {editingTotal ? (
              <div className="mt-1.5 flex items-center gap-2">
                <span aria-hidden className="text-sm text-plum-500">{getCurrency(currency).symbol}</span>
                <Input
                  type="number"
                  min={0}
                  step="any"
                  value={totalDraft}
                  onChange={(e) => setTotalDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") commitTotal();
                    if (e.key === "Escape") setEditingTotal(false);
                  }}
                  aria-label="New total budget amount"
                  className="w-36"
                />
                <Button size="sm" onClick={commitTotal}>
                  Save
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setEditingTotal(false)}>
                  Cancel
                </Button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setTotalDraft(String(minorToMajor(plan.brief.totalBudgetMinor, currency)));
                  setEditingTotal(true);
                }}
                className="group mt-1 flex items-baseline gap-2 rounded-lg font-serif text-3xl font-semibold text-plum-950 hover:bg-ivory-100"
                title="Click to edit the total budget"
              >
                {formatMoney(plan.brief.totalBudgetMinor, currency)}
                <span className="text-xs font-normal text-plum-400 group-hover:text-plum-700">edit</span>
              </button>
            )}
          </div>
          <dl className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-plum-500">Planned</dt>
              <dd className="font-medium text-plum-900">{formatMoney(summary.plannedTotalMinor, currency)}</dd>
            </div>
            <div>
              <dt className="text-xs text-plum-500">Recorded spending</dt>
              <dd className="font-medium text-plum-900">{formatMoney(summary.actualTotalMinor, currency)}</dd>
            </div>
            <div>
              <dt className="text-xs text-plum-500">Per guest</dt>
              <dd className="font-medium text-plum-900">
                {formatMoney(summary.costPerGuestMinor, currency)}
                <span className="ml-1 text-xs font-normal text-plum-400">×{plan.brief.guestCount}</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-plum-500">Remaining (actual)</dt>
              <dd className={summary.remainingMinor < 0 ? "font-medium text-wine-700" : "font-medium text-sage-700"}>
                {formatMoney(summary.remainingMinor, currency)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-plum-500">Unallocated</dt>
              <dd className="font-medium text-plum-900">{formatMoney(summary.unallocatedMinor, currency)}</dd>
            </div>
            <div className="flex items-end">
              {percentSum !== 100 && (
                <Button size="sm" variant="secondary" onClick={rebalanceTo100}>
                  Rebalance to 100%
                </Button>
              )}
            </div>
          </dl>
        </div>

        {summary.overBudgetMinor > 0 && (
          <p role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-wine-100 bg-wine-100/50 px-3 py-2 text-sm text-wine-700">
            <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
            Recorded spending is {formatMoney(summary.overBudgetMinor, currency)} over the total budget. Trim scope or move money between categories.
          </p>
        )}
        {summary.plannedOverTotal && (
          <p role="alert" className="mt-3 flex items-start gap-2 rounded-lg border border-gold-100 bg-gold-50 px-3 py-2 text-sm text-gold-700">
            <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
            Category percentages sum to {percentSum}% — more than the budget. Use “Rebalance to 100%”.
          </p>
        )}
        {percentSum < 100 && plan.categories.length > 0 && (
          <p className="mt-3 flex items-start gap-2 rounded-lg border border-ivory-200 bg-ivory-100 px-3 py-2 text-sm text-plum-700">
            <TrendingDown aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-sage-600" />
            {formatMoney(summary.unallocatedMinor, currency)} ({100 - percentSum}%) is unallocated. Assign it to a category or rebalance.
          </p>
        )}
      </Card>

      {/* Categories */}
      <Card>
        <CardHeader
          title="Categories"
          subtitle="Edit percentages directly — planned amounts recalculate instantly. Marked categories usually scale with guest count."
          icon={<Users aria-hidden className="h-5 w-5" />}
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <caption className="sr-only">Budget categories with allocations, planned amounts and spending</caption>
            <thead>
              <tr className="border-b border-ivory-200 text-left text-xs uppercase tracking-wide text-plum-400">
                <th scope="col" className="px-5 py-2.5 font-medium">Category</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Allocation</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Planned</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Recorded</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Remaining</th>
                <th scope="col" className="px-5 py-2.5 font-medium"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200">
              {summary.perCategory.map(({ category, actualSpentMinor, remainingPlannedMinor, isOverActual, isGuestSensitive }) => (
                <tr key={category.id}>
                  <td className="px-5 py-2.5">
                    <label className="sr-only" htmlFor={`name-${category.id}`}>
                      Category name
                    </label>
                    <input
                      id={`name-${category.id}`}
                      value={category.name}
                      onChange={(e) => renameCategory(category.id, e.target.value)}
                      maxLength={80}
                      className="w-full min-w-32 rounded border border-transparent bg-transparent px-1 py-0.5 font-medium text-plum-900 hover:border-ivory-300 focus:border-plum-500 focus:outline-none"
                    />
                    <span className="mt-0.5 flex flex-wrap gap-1.5">
                      {category.isContingency && <Badge tone="gold">Contingency</Badge>}
                      {isGuestSensitive && <Badge tone="info">Guest-sensitive</Badge>}
                      {isOverActual && <Badge tone="danger">Over plan</Badge>}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <label className="sr-only" htmlFor={`pct-${category.id}`}>
                      Allocation percent for {category.name}
                    </label>
                    <span className="flex items-center gap-1">
                      <Input
                        id={`pct-${category.id}`}
                        type="number"
                        min={0}
                        max={100}
                        value={category.allocationPercent}
                        onChange={(e) => setCategoryPercent(category.id, Number(e.target.value))}
                        className="w-20 px-2 py-1 text-right"
                      />
                      <span aria-hidden className="text-plum-400">%</span>
                    </span>
                  </td>
                  <td className="px-3 py-2.5 font-medium text-plum-900">{formatMoney(category.plannedAmountMinor, currency)}</td>
                  <td className="px-3 py-2.5 text-plum-700">{formatMoney(actualSpentMinor, currency)}</td>
                  <td className={"px-3 py-2.5 " + (remainingPlannedMinor < 0 ? "font-medium text-wine-700" : "text-plum-700")}>
                    {formatMoney(remainingPlannedMinor, currency)}
                  </td>
                  <td className="px-5 py-2.5 text-right">
                    <DeleteCategoryButton name={category.name} onDelete={() => removeCategory(category.id)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-ivory-200 px-5 py-3.5">
          <label className="sr-only" htmlFor="new-category">
            New category name
          </label>
          <Input
            id="new-category"
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && newCategoryName.trim()) {
                addCategory(newCategoryName.trim());
                setNewCategoryName("");
              }
            }}
            placeholder="Add a category (e.g. Gifts)"
            maxLength={80}
            className="max-w-xs"
          />
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              if (newCategoryName.trim()) {
                addCategory(newCategoryName.trim());
                setNewCategoryName("");
              }
            }}
          >
            <Plus aria-hidden className="h-4 w-4" />
            Add category
          </Button>
        </div>
      </Card>

      {/* Chart */}
      <Card>
        <CardHeader title="Planned allocation" subtitle="Where the budget is assigned right now" />
        <BudgetChart categories={plan.categories} currency={currency} />
      </Card>

      {/* Expenses */}
      <Card>
        <CardHeader
          title="Recorded expenses"
          subtitle="Actual spending — kept strictly separate from planned allocations"
        />
        <div className="px-5 py-4">
          <div className="grid gap-2 sm:grid-cols-[1fr_1fr_120px_140px_auto]">
            <label className="sr-only" htmlFor="exp-cat">Expense category</label>
            <label className="sr-only" htmlFor="exp-label">Expense description</label>
            <label className="sr-only" htmlFor="exp-amount">Expense amount</label>
            <label className="sr-only" htmlFor="exp-date">Expense date</label>
            <Select
              id="exp-cat"
              value={expense.categoryId}
              onChange={(e) => setExpense((x) => ({ ...x, categoryId: e.target.value }))}
            >
              <option value="">Category…</option>
              {plan.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Input
              id="exp-label"
              value={expense.label}
              onChange={(e) => setExpense((x) => ({ ...x, label: e.target.value }))}
              placeholder="Description (venue advance…)"
              maxLength={160}
            />
            <Input
              id="exp-amount"
              type="number"
              min={0}
              step="any"
              value={expense.amount}
              onChange={(e) => setExpense((x) => ({ ...x, amount: e.target.value }))}
              placeholder="Amount"
              aria-label="Expense amount"
            />
            <Input
              id="exp-date"
              type="date"
              value={expense.date}
              onChange={(e) => setExpense((x) => ({ ...x, date: e.target.value }))}
              aria-label="Expense date (optional)"
            />
            <Button onClick={submitExpense} size="md">
              <Plus aria-hidden className="h-4 w-4" />
              Record
            </Button>
          </div>

          {plan.expenses.length === 0 ? (
            <p className="mt-4 text-sm text-plum-500">
              No expenses recorded yet. Add real payments here as you make them — estimates stay in “Planned”.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-ivory-200 rounded-lg border border-ivory-200">
              {plan.expenses.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-plum-900">{e.label}</p>
                    <p className="text-xs text-plum-500">
                      {categoryById(e.categoryId)?.name ?? "Uncategorized"}
                      {e.date ? ` · ${e.date}` : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="font-medium text-plum-900">{formatMoney(e.amountMinor, currency)}</span>
                    <button
                      type="button"
                      onClick={() => deleteExpense(e.id)}
                      aria-label={`Delete expense ${e.label}`}
                      className="rounded p-1 text-plum-300 hover:bg-wine-100 hover:text-wine-700"
                    >
                      <Trash2 aria-hidden className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>

      {overCategories.length > 0 && (
        <Card className="border-gold-100 bg-gold-50 p-4">
          <p className="flex items-start gap-2 text-sm text-gold-700">
            <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <strong>Suggested savings review:</strong>{" "}
              {overCategories.map((p) => `“${p.category.name}”`).join(", ")} {" "}
              {overCategories.length === 1 ? "is" : "are"} over plan. Ask the assistant for trade-off ideas, or
              move allocation from lower-priority categories.
            </span>
          </p>
        </Card>
      )}
    </div>
  );
}

function DeleteCategoryButton({ name, onDelete }: { name: string; onDelete: () => void }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        aria-label={`Remove category ${name}`}
        className="rounded p-1 text-plum-300 hover:bg-wine-100 hover:text-wine-700"
      >
        <Trash2 aria-hidden className="h-4 w-4" />
      </button>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs">
      <button type="button" onClick={onDelete} className="rounded bg-wine-700 px-2 py-1 font-medium text-white hover:bg-wine-600">
        Delete
      </button>
      <button type="button" onClick={() => setConfirming(false)} className="rounded px-1.5 py-1 text-plum-500 hover:bg-ivory-100">
        Keep
      </button>
    </span>
  );
}
