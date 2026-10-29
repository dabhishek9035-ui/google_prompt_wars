"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Printer, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { computeBudgetSummary } from "@/lib/budget";
import { formatMoney } from "@/lib/currencies";
import { formatDisplayDate, localTodayStr, diffInDays } from "@/lib/dates";
import { isOverdue } from "@/lib/timeline";
import { loadPlan, deletePlan } from "@/lib/storage";
import { EVENT_TYPE_LABELS, PRIORITY_LABELS, VENDOR_STATUS_LABELS } from "@/lib/constants";
import type { EventPlan } from "@/lib/types";

export function PrintReportClient({ eventId }: { eventId: string }) {
  const [plan, setPlan] = useState<EventPlan | null | "loading">("loading");

  useEffect(() => {
    const loaded = loadPlan(eventId);
    setPlan(loaded);
    if (loaded) {
      // Give the browser a tick to lay out, then open the print dialog.
      const timer = setTimeout(() => window.print(), 400);
      return () => clearTimeout(timer);
    }
  }, [eventId]);

  if (plan === "loading") {
    return (
      <p className="p-10 text-center text-sm text-plum-500" aria-live="polite">
        Preparing your report…
      </p>
    );
  }

  if (!plan) {
    return (
      <div className="p-10 text-center">
        <h1 className="font-serif text-2xl font-semibold text-plum-950">Plan not found</h1>
        <p className="mt-2 text-sm text-plum-600">This plan isn&apos;t saved in this browser.</p>
        <Link href="/dashboard" className="mt-4 inline-block text-sm text-plum-700 underline">
          Back to my events
        </Link>
      </div>
    );
  }

  const today = localTodayStr();
  const summary = computeBudgetSummary(plan.brief.totalBudgetMinor, plan.categories, plan.expenses, plan.brief.guestCount);
  const daysLeft = diffInDays(today, plan.brief.eventDate);

  return (
    <div className="mx-auto max-w-3xl px-6 py-8 print:py-0">
      <div className="no-print mb-6 flex items-center justify-between">
        <Link href={`/dashboard/${plan.id}`} className="text-sm text-plum-700 underline">
          ← Back to workspace
        </Link>
        <Button onClick={() => window.print()}>
          <Printer aria-hidden className="h-4 w-4" />
          Print / Save as PDF
        </Button>
      </div>

      <header className="border-b-2 border-plum-900 pb-4">
        <p className="flex items-center gap-2 text-sm text-plum-600">
          <Sparkles aria-hidden className="h-4 w-4 text-gold-600" />
          GatherWise event plan
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-plum-950">{plan.brief.name}</h1>
        <p className="mt-1 text-sm text-plum-700">
          {EVENT_TYPE_LABELS[plan.brief.type]} · {formatDisplayDate(plan.brief.eventDate)} ·{" "}
          {plan.brief.guestCount} guests · {plan.brief.city || "Location TBD"}
          {daysLeft >= 0 ? ` · ${daysLeft} day${daysLeft === 1 ? "" : "s"} remaining` : " · past event"}
        </p>
        <p className="mt-1 text-xs text-plum-500">{plan.meta.sourceNote}</p>
      </header>

      <section className="mt-6 print-break-avoid">
        <h2 className="font-serif text-xl font-semibold text-plum-950">Summary</h2>
        <p className="mt-2 text-sm leading-relaxed text-plum-800">{plan.summary}</p>
      </section>

      <section className="mt-6 print-break-avoid">
        <h2 className="font-serif text-xl font-semibold text-plum-950">Budget</h2>
        <table className="mt-2 w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-plum-300 text-left text-xs uppercase text-plum-500">
              <th className="py-1.5 pr-2 font-medium">Category</th>
              <th className="py-1.5 pr-2 font-medium">%</th>
              <th className="py-1.5 pr-2 font-medium">Planned</th>
              <th className="py-1.5 pr-2 font-medium">Recorded</th>
              <th className="py-1.5 font-medium">Remaining</th>
            </tr>
          </thead>
          <tbody>
            {plan.categories.map((c) => {
              const actual = plan.expenses
                .filter((e) => e.categoryId === c.id)
                .reduce((a, e) => a + e.amountMinor, 0);
              return (
                <tr key={c.id} className="border-b border-ivory-200">
                  <td className="py-1.5 pr-2">{c.name}</td>
                  <td className="py-1.5 pr-2">{c.allocationPercent}%</td>
                  <td className="py-1.5 pr-2">{formatMoney(c.plannedAmountMinor, plan.brief.currency)}</td>
                  <td className="py-1.5 pr-2">{formatMoney(actual, plan.brief.currency)}</td>
                  <td className="py-1.5">{formatMoney(c.plannedAmountMinor - actual, plan.brief.currency)}</td>
                </tr>
              );
            })}
            <tr className="font-semibold">
              <td className="py-1.5 pr-2">Total</td>
              <td className="py-1.5 pr-2">{plan.categories.reduce((a, c) => a + c.allocationPercent, 0)}%</td>
              <td className="py-1.5 pr-2">{formatMoney(summary.plannedTotalMinor, plan.brief.currency)}</td>
              <td className="py-1.5 pr-2">{formatMoney(summary.actualTotalMinor, plan.brief.currency)}</td>
              <td className="py-1.5">{formatMoney(summary.remainingMinor, plan.brief.currency)}</td>
            </tr>
          </tbody>
        </table>
        <p className="mt-1.5 text-xs text-plum-500">
          Per guest: {formatMoney(summary.costPerGuestMinor, plan.brief.currency)}. All amounts are planning
          estimates — confirm with real supplier quotes.
        </p>
      </section>

      <section className="mt-6 print-break-avoid">
        <h2 className="font-serif text-xl font-semibold text-plum-950">Timeline</h2>
        <table className="mt-2 w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-plum-300 text-left text-xs uppercase text-plum-500">
              <th className="py-1.5 pr-2 font-medium">Due</th>
              <th className="py-1.5 pr-2 font-medium">Task</th>
              <th className="py-1.5 pr-2 font-medium">Priority</th>
              <th className="py-1.5 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {[...plan.tasks]
              .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
              .map((t) => (
                <tr key={t.id} className="border-b border-ivory-200">
                  <td className="py-1.5 pr-2 whitespace-nowrap">
                    {formatDisplayDate(t.dueDate)}
                    {isOverdue(t, today) && <span className="ml-1 font-medium text-wine-700">(overdue)</span>}
                  </td>
                  <td className="py-1.5 pr-2">
                    {t.title}
                    {t.description && <span className="block text-xs text-plum-500">{t.description}</span>}
                  </td>
                  <td className="py-1.5 pr-2">{PRIORITY_LABELS[t.priority]}</td>
                  <td className="py-1.5">{t.status === "done" ? "Done" : t.status === "in_progress" ? "In progress" : "To do"}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </section>

      <section className="mt-6 print-break-avoid">
        <h2 className="font-serif text-xl font-semibold text-plum-950">Vendors & services</h2>
        <table className="mt-2 w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-plum-300 text-left text-xs uppercase text-plum-500">
              <th className="py-1.5 pr-2 font-medium">Service</th>
              <th className="py-1.5 pr-2 font-medium">Supplier</th>
              <th className="py-1.5 pr-2 font-medium">Contact</th>
              <th className="py-1.5 pr-2 font-medium">Quote</th>
              <th className="py-1.5 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {plan.vendors.map((v) => (
              <tr key={v.id} className="border-b border-ivory-200">
                <td className="py-1.5 pr-2">{v.serviceType}</td>
                <td className="py-1.5 pr-2">{v.providerName || "—"}</td>
                <td className="py-1.5 pr-2">{v.contact || "—"}</td>
                <td className="py-1.5 pr-2">{v.quotedAmountMinor != null ? formatMoney(v.quotedAmountMinor, plan.brief.currency) : "—"}</td>
                <td className="py-1.5">{VENDOR_STATUS_LABELS[v.status]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="mt-6 print-break-avoid">
        <h2 className="font-serif text-xl font-semibold text-plum-950">Risks & contingencies</h2>
        <ul className="mt-2 space-y-1.5 text-sm text-plum-800">
          {plan.risks.map((r) => (
            <li key={r.id}>
              <strong>{r.risk}</strong> — {r.mitigation}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6 print-break-avoid">
        <h2 className="font-serif text-xl font-semibold text-plum-950">Assumptions</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-plum-800">
          {plan.assumptions.map((a, i) => (
            <li key={i}>{a}</li>
          ))}
        </ul>
      </section>

      <footer className="mt-8 border-t border-ivory-300 pt-3 text-xs text-plum-500">
        Generated by GatherWise on {formatDisplayDate(today)}. Estimates only — GatherWise has not
        contacted vendors or verified prices/availability.
        <button
          type="button"
          className="no-print ml-3 text-wine-700 underline"
          onClick={() => {
            if (window.confirm("Delete this plan from this browser?")) {
              deletePlan(plan.id);
              window.location.href = "/dashboard";
            }
          }}
        >
          Delete this plan
        </button>
      </footer>
    </div>
  );
}
