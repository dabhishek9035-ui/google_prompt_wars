"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { daysUntil } from "@/lib/chat-context";
import { formatDisplayDate, localTodayStr } from "@/lib/dates";
import { formatMoney } from "@/lib/currencies";
import { deletePlan, loadPlans } from "@/lib/storage";
import { EVENT_TYPE_LABELS } from "@/lib/constants";
import type { EventPlan } from "@/lib/types";

export default function DashboardListPage() {
  const [plans, setPlans] = useState<EventPlan[] | null>(null);
  const [today, setToday] = useState<string | null>(null);

  useEffect(() => {
    setPlans(loadPlans().plans);
    setToday(localTodayStr());
  }, []);

  const remove = (id: string) => {
    deletePlan(id);
    setPlans((prev) => (prev ? prev.filter((p) => p.id !== id) : prev));
  };

  return (
    <div className="min-h-screen">
      <main id="main-content" className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-serif text-3xl font-semibold text-plum-950">My events</h1>
            <p className="mt-1 text-sm text-plum-500">
              Plans are saved in this browser — export or print them for a permanent copy.
            </p>
          </div>
          <Link
            href="/plan/new"
            className="inline-flex items-center gap-2 rounded-lg bg-plum-900 px-4 py-2.5 text-sm font-medium text-ivory-50 hover:bg-plum-800"
          >
            <Plus aria-hidden className="h-4 w-4" />
            New event
          </Link>
        </div>

        {plans === null ? (
          <p className="mt-10 text-sm text-plum-500">Loading…</p>
        ) : plans.length === 0 ? (
          <div className="mt-10 rounded-xl border border-dashed border-ivory-300 bg-white p-10 text-center">
            <CalendarClock aria-hidden className="mx-auto h-8 w-8 text-plum-300" />
            <p className="mt-3 font-serif text-lg font-semibold text-plum-900">No events yet</p>
            <p className="mt-1 text-sm text-plum-500">
              Plan a wedding, birthday or community event — or open the built-in sample.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <Link
                href="/plan/new"
                className="rounded-lg bg-plum-900 px-4 py-2.5 text-sm font-medium text-ivory-50 hover:bg-plum-800"
              >
                Plan an event
              </Link>
            </div>
          </div>
        ) : (
          <ul className="mt-8 grid gap-4 sm:grid-cols-2">
            {plans.map((plan) => {
              const remaining = today ? daysUntil(plan.brief.eventDate, today) : null;
              return (
                <Card as="li" key={plan.id} className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/dashboard/${plan.id}`}
                        className="font-serif text-lg font-semibold text-plum-900 hover:underline"
                      >
                        {plan.brief.name}
                      </Link>
                      <p className="mt-0.5 text-sm text-plum-500">
                        {EVENT_TYPE_LABELS[plan.brief.type]} · {formatDisplayDate(plan.brief.eventDate)}
                      </p>
                    </div>
                    {remaining !== null && (
                      <Badge tone={remaining < 0 ? "danger" : remaining <= 14 ? "warning" : "sage"}>
                        {remaining < 0 ? "Past event" : `${remaining} day${remaining === 1 ? "" : "s"} to go`}
                      </Badge>
                    )}
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-plum-600">
                    <span>{formatMoney(plan.brief.totalBudgetMinor, plan.brief.currency)} budget</span>
                    <span>{plan.brief.guestCount} guests</span>
                    <Badge tone={plan.meta.source === "ai" ? "info" : "neutral"}>
                      {plan.meta.source === "ai" ? "AI plan" : "Template plan"}
                    </Badge>
                  </div>
                  <div className="mt-4 flex items-center justify-between">
                    <Link
                      href={`/dashboard/${plan.id}`}
                      className="text-sm font-medium text-plum-700 underline-offset-2 hover:underline"
                    >
                      Open workspace →
                    </Link>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => remove(plan.id)}
                      aria-label={`Delete ${plan.brief.name}`}
                      className="text-plum-400 hover:text-wine-700"
                    >
                      <Trash2 aria-hidden className="h-4 w-4" />
                    </Button>
                  </div>
                </Card>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}
