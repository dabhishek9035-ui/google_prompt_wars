"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  CalendarClock,
  Download,
  Info,
  Lightbulb,
  MessageCircleHeart,
  Printer,
  Trash2,
  TriangleAlert,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Tabs, TabPanel } from "@/components/ui/Tabs";
import { usePlan } from "@/components/providers/PlanProvider";
import { OverviewPanel } from "@/components/dashboard/OverviewPanel";
import { BudgetPanel } from "@/components/budget/BudgetPanel";
import { TimelinePanel } from "@/components/timeline/TimelinePanel";
import { VendorsPanel } from "@/components/vendors/VendorsPanel";
import { IdeasPanel } from "@/components/ideas/IdeasPanel";
import { AssistantPanel } from "@/components/assistant/AssistantPanel";
import { daysUntil } from "@/lib/chat-context";
import { formatDisplayDate } from "@/lib/dates";
import { VENUE_TYPE_LABELS } from "@/lib/constants";
import type { ChangeNote } from "@/lib/types";

const TABS = [
  { id: "overview", label: "Overview", icon: <CalendarClock aria-hidden className="h-4 w-4" /> },
  { id: "budget", label: "Budget", icon: <Wallet aria-hidden className="h-4 w-4" /> },
  { id: "timeline", label: "Timeline", icon: <CalendarClock aria-hidden className="h-4 w-4" /> },
  { id: "vendors", label: "Vendors", icon: <Users aria-hidden className="h-4 w-4" /> },
  { id: "ideas", label: "Ideas", icon: <Lightbulb aria-hidden className="h-4 w-4" /> },
  { id: "assistant", label: "Assistant", icon: <MessageCircleHeart aria-hidden className="h-4 w-4" /> },
];

export function DashboardWorkspace() {
  const { plan, today } = usePlan();
  const [activeTab, setActiveTab] = useState("overview");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(plan, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gatherwise-${plan.brief.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "plan"}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const remaining = today ? daysUntil(plan.brief.eventDate, today) : null;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-ivory-200 bg-ivory-50/95 backdrop-blur no-print">
        <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <Link
                href="/dashboard"
                aria-label="Back to my events"
                className="rounded-md p-1.5 text-plum-500 hover:bg-ivory-100 hover:text-plum-900"
              >
                <ArrowLeft aria-hidden className="h-4 w-4" />
              </Link>
              <div className="min-w-0">
                <h1 className="truncate font-serif text-xl font-semibold text-plum-950">
                  {plan.brief.name}
                </h1>
                <p className="mt-0.5 truncate text-sm text-plum-500">
                  {formatDisplayDate(plan.brief.eventDate)} · {plan.brief.guestCount} guests ·{" "}
                  {plan.brief.city || "Location TBD"} · {VENUE_TYPE_LABELS[plan.brief.venueType]}
                </p>
              </div>
              {remaining !== null && (
                <Badge tone={remaining < 0 ? "neutral" : remaining <= 14 ? "warning" : "sage"}>
                  {remaining < 0 ? "Past event" : `${remaining} day${remaining === 1 ? "" : "s"} to go`}
                </Badge>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" onClick={exportJson}>
                <Download aria-hidden className="h-4 w-4" />
                Export JSON
              </Button>
              <Link href={`/dashboard/${plan.id}/print`}>
                <Button variant="secondary" size="sm">
                  <Printer aria-hidden className="h-4 w-4" />
                  Print
                </Button>
              </Link>
              {confirmDelete ? (
                <span className="flex items-center gap-1.5">
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      import("@/lib/storage").then(({ deletePlan }) => {
                        deletePlan(plan.id);
                        window.location.href = "/dashboard";
                      });
                    }}
                  >
                    Confirm delete
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                    <X aria-hidden className="h-4 w-4" />
                    <span className="sr-only">Cancel delete</span>
                  </Button>
                </span>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-plum-400 hover:text-wine-700"
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 aria-hidden className="h-4 w-4" />
                  <span className="sr-only">Delete plan</span>
                </Button>
              )}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Badge tone={plan.meta.source === "ai" ? "info" : "neutral"}>
              {plan.meta.source === "ai" ? "AI-generated plan" : "Template plan (demo mode)"}
            </Badge>
            {plan.meta.fallbackReason && (
              <Badge tone="warning">
                <TriangleAlert aria-hidden className="h-3 w-3" />
                AI unavailable — template shown
              </Badge>
            )}
            <span className="text-xs text-plum-400">{plan.meta.sourceNote}</span>
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <ChangeNotesBanner />
        <Tabs items={TABS} active={activeTab} onChange={setActiveTab} ariaLabel="Plan sections" className="mb-5" />
        <TabPanel id="overview" active={activeTab}>
          <OverviewPanel />
        </TabPanel>
        <TabPanel id="budget" active={activeTab}>
          <BudgetPanel />
        </TabPanel>
        <TabPanel id="timeline" active={activeTab}>
          <TimelinePanel />
        </TabPanel>
        <TabPanel id="vendors" active={activeTab}>
          <VendorsPanel />
        </TabPanel>
        <TabPanel id="ideas" active={activeTab}>
          <IdeasPanel />
        </TabPanel>
        <TabPanel id="assistant" active={activeTab}>
          <AssistantPanel />
        </TabPanel>
      </main>
    </div>
  );
}

function ChangeNotesBanner() {
  const { changeNotes, dismissChangeNotes } = usePlan();
  if (changeNotes.length === 0) return null;
  return (
    <section
      aria-live="polite"
      aria-label="What changed after your edit"
      className="mb-5 rounded-xl border border-gold-100 bg-gold-50 p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="flex items-center gap-2 font-serif text-base font-semibold text-gold-700">
          <Info aria-hidden className="h-4 w-4" />
          What changed
        </h2>
        <button
          type="button"
          onClick={dismissChangeNotes}
          aria-label="Dismiss change notes"
          className="rounded-md p-1 text-gold-700 hover:bg-gold-100"
        >
          <X aria-hidden className="h-4 w-4" />
        </button>
      </div>
      <ul className="mt-2 space-y-2">
        {changeNotes.map((note: ChangeNote) => (
          <li key={note.id} className="text-sm leading-relaxed text-plum-800">
            <Badge
              tone={note.severity === "critical" ? "danger" : note.severity === "warning" ? "warning" : "neutral"}
              className="mr-2 align-middle"
            >
              {note.severity}
            </Badge>
            <strong>{note.title}.</strong> {note.detail}
          </li>
        ))}
      </ul>
    </section>
  );
}
