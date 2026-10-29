"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { DashboardWorkspace } from "@/components/dashboard/DashboardWorkspace";
import { PlanProvider, usePlanLoader } from "@/components/providers/PlanProvider";

export function EventDashboardClient({ eventId }: { eventId: string }) {
  const { plan, loading } = usePlanLoader(eventId);

  useEffect(() => {
    if (!loading && !plan) {
      document.title = "Event not found · GatherWise";
    }
  }, [loading, plan]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-plum-500" aria-live="polite">
          Opening your plan…
        </p>
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="max-w-md rounded-xl border border-ivory-200 bg-white p-8 text-center">
          <h1 className="font-serif text-2xl font-semibold text-plum-950">Plan not found</h1>
          <p className="mt-2 text-sm leading-relaxed text-plum-600">
            There&apos;s no saved event with this id in this browser. Plans live in local storage —
            they won&apos;t appear in a different browser or after clearing site data.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/plan/new"
              className="rounded-lg bg-plum-900 px-4 py-2.5 text-sm font-medium text-ivory-50 hover:bg-plum-800"
            >
              Plan a new event
            </Link>
            <Link href="/dashboard">
              <Button variant="secondary">My events</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <PlanProvider initialPlan={plan}>
      <DashboardWorkspace />
    </PlanProvider>
  );
}
