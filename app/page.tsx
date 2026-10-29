import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  ClipboardList,
  HandCoins,
  Lightbulb,
  MessageCircleHeart,
  RefreshCcwDot,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { SamplePlanButton } from "@/components/landing/SamplePlanButton";
import { Atmosphere } from "@/components/atmosphere/Atmosphere";
import { Reveal } from "@/components/atmosphere/Reveal";
import { Badge } from "@/components/ui/Badge";

export const metadata: Metadata = {
  title: "GatherWise — Plan celebrations thoughtfully",
};

const FEATURES = [
  {
    icon: <Wallet aria-hidden className="h-5 w-5" />,
    title: "A budget that adds up",
    body: "Category allocations always reconcile to your total — to the last rupee. Track real spending separately from the plan and see warnings before you overspend.",
  },
  {
    icon: <CalendarClock aria-hidden className="h-5 w-5" />,
    title: "A timeline with real deadlines",
    body: "Every task gets a due date worked back from your event date, with priorities and dependencies. Overdue work is flagged, never silently rescheduled.",
  },
  {
    icon: <ClipboardList aria-hidden className="h-5 w-5" />,
    title: "A vendor checklist you control",
    body: "Track venue, catering, photography and more with contacts, quotes and booking status — plus the right questions to ask each supplier.",
  },
  {
    icon: <Lightbulb aria-hidden className="h-5 w-5" />,
    title: "Ideas that fit your constraints",
    body: "Themes, decor, food and activities explained in terms of your event type, guest count and budget — each with a lower-cost alternative.",
  },
  {
    icon: <MessageCircleHeart aria-hidden className="h-5 w-5" />,
    title: "An assistant that knows your plan",
    body: "Ask what to do first, what 30 more guests would cost, or how to cut 15%. Proposed changes are shown as previews before anything is saved.",
  },
  {
    icon: <RefreshCcwDot aria-hidden className="h-5 w-5" />,
    title: "Replanning, not regenerating",
    body: "Change a budget or guest count and GatherWise recalculates the affected numbers, explains the consequences and suggests trade-offs. Your edits are never erased.",
  },
];

const EVENT_TYPES = ["Weddings", "Birthdays", "Anniversaries", "College events", "Community gatherings"];

export default function LandingPage() {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-ivory-200 bg-ivory-50/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-serif text-xl font-semibold text-plum-900">
            <Sparkles aria-hidden className="h-5 w-5 text-gold-600" />
            GatherWise
          </Link>
          <nav aria-label="Main" className="hidden items-center gap-6 text-sm text-plum-700 sm:flex">
            <a href="#features" className="hover:text-plum-900">Features</a>
            <a href="#how" className="hover:text-plum-900">How it works</a>
            <Link href="/dashboard" className="hover:text-plum-900">My events</Link>
          </nav>
          <Link
            href="/plan/new"
            className="rounded-lg bg-plum-900 px-4 py-2 text-sm font-medium text-ivory-50 hover:bg-plum-800"
          >
            Start planning
          </Link>
        </div>
      </header>

      <main id="main-content">
        {/* Hero */}
        <section className="grain relative overflow-hidden border-b border-ivory-200">
          <Atmosphere variant="hero" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:py-20">
            <div className="relative">
              <div className="hero-scrim pointer-events-none absolute -inset-x-8 -inset-y-10 -z-10 hidden lg:block" />
              <Badge tone="gold" className="mb-5">
                <Sparkles aria-hidden className="h-3.5 w-3.5" />
                AI-assisted, constraint-aware planning
              </Badge>
              <h1 className="font-serif text-4xl font-semibold leading-tight text-plum-950 sm:text-5xl">
                Your event,{" "}
                <span className="text-plum-600">thoughtfully planned.</span>
              </h1>
              <p className="mt-4 max-w-xl text-lg leading-relaxed text-plum-700">
                Turn a date, a guest count and a budget into a plan you can actually use — a
                reconciled budget, a dated checklist, a vendor tracker and ideas that fit.
                When plans change, GatherWise recalculates and explains what to do next.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/plan/new"
                  className="inline-flex items-center gap-2 rounded-lg bg-plum-900 px-6 py-3 text-base font-medium text-ivory-50 hover:bg-plum-800"
                >
                  Create your event
                  <ArrowRight aria-hidden className="h-4 w-4" />
                </Link>
                <SamplePlanButton />
              </div>
              <p className="mt-5 flex items-center gap-2 text-sm text-plum-500">
                <ShieldCheck aria-hidden className="h-4 w-4 text-sage-600" />
                No sign-up. Plans are saved in your browser — export or print them anytime.
              </p>
            </div>

            {/* Static, CSS-only product preview */}
            <div aria-hidden className="hidden lg:block">
              <div className="lift rotate-1 rounded-2xl border border-ivory-200 bg-white/95 p-5 shadow-[0_18px_40px_-20px_rgba(52,27,48,0.35)] backdrop-blur-sm">
                <div className="flex items-center justify-between">
                  <p className="font-serif text-base font-semibold text-plum-900">Aarav&apos;s 30th Birthday</p>
                  <Badge tone="sage">42 days to go</Badge>
                </div>
                <div className="mt-4 space-y-3">
                  <div>
                    <div className="flex justify-between text-xs text-plum-600">
                      <span>Budget · ₹40,000</span>
                      <span>₹12,500 spent</span>
                    </div>
                    <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-ivory-200">
                      <div className="h-full w-[31%] rounded-full bg-plum-700" />
                    </div>
                  </div>
                  {[
                    { label: "Catering & cake", pct: 34, w: "w-[34%]", tone: "bg-sage-500" },
                    { label: "Venue & rental", pct: 16, w: "w-[16%]", tone: "bg-gold-500" },
                    { label: "Decoration", pct: 14, w: "w-[14%]", tone: "bg-plum-300" },
                    { label: "Contingency", pct: 3, w: "w-[3%]", tone: "bg-clay-600" },
                  ].map((row) => (
                    <div key={row.label} className="flex items-center gap-3 text-xs text-plum-700">
                      <span className="w-32 shrink-0">{row.label}</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-ivory-200">
                        <div className={`h-full rounded-full ${row.tone} ${row.w}`} />
                      </div>
                      <span className="w-8 text-right">{row.pct}%</span>
                    </div>
                  ))}
                </div>
                <div className="mt-5 rounded-lg border border-gold-100 bg-gold-50 p-3 text-xs leading-relaxed text-gold-700">
                  <strong>Guests changed to 120:</strong> per-guest budget moved from ₹500 to ₹333 —
                  catering, seating and transport need review.
                </div>
                <div className="mt-3 flex items-center gap-2 rounded-lg border border-ivory-200 p-3 text-xs text-plum-600">
                  <MessageCircleHeart aria-hidden className="h-4 w-4 text-plum-500" />
                  &ldquo;How can I cut the budget by 15%?&rdquo; — preview, then apply.
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Event types */}
        <section className="border-b border-ivory-200 bg-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-2 px-4 py-5 text-sm text-plum-600 sm:px-6">
            {EVENT_TYPES.map((t) => (
              <span key={t} className="flex items-center gap-2">
                <Sparkles aria-hidden className="h-3.5 w-3.5 text-gold-500" />
                {t}
              </span>
            ))}
          </div>
        </section>

        {/* Features */}
        <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="font-serif text-3xl font-semibold text-plum-950">
            A planning workspace, not a chat box
          </h2>
          <p className="mt-3 max-w-2xl text-plum-700">
            Everything the assistant suggests lands in structured, editable panels you can
            act on — and every number is computed by GatherWise&apos;s own tested logic, not
            invented by a model.
          </p>
          <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} delay={(i % 3) * 70}>
                <li className="lift h-full rounded-xl border border-ivory-200 bg-white p-5">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-plum-50 text-plum-700">
                    {f.icon}
                  </span>
                  <h3 className="mt-3 font-serif text-lg font-semibold text-plum-900">{f.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-plum-700">{f.body}</p>
                </li>
              </Reveal>
            ))}
          </ul>
        </section>

        {/* How it works */}
        <section id="how" className="border-y border-ivory-200 bg-plum-950 text-ivory-100">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <h2 className="font-serif text-3xl font-semibold text-ivory-50">How it works</h2>
            <ol className="mt-10 grid gap-8 sm:grid-cols-3">
              {[
                {
                  icon: <Users aria-hidden className="h-5 w-5" />,
                  title: "Describe the celebration",
                  body: "Type, date, city, guests, budget and vibe — a four-step wizard with sensible defaults. Optional questions stay optional.",
                },
                {
                  icon: <HandCoins aria-hidden className="h-5 w-5" />,
                  title: "Get a structured plan",
                  body: "AI proposes the structure; GatherWise computes every amount and date deterministically, so budgets reconcile exactly.",
                },
                {
                  icon: <RefreshCcwDot aria-hidden className="h-5 w-5" />,
                  title: "Change constraints, stay on track",
                  body: "Move the budget, add guests, shift the date — see what breaks, what it costs and what to do first. Export or print when you're ready.",
                },
              ].map((step, i) => (
                <Reveal key={step.title} delay={i * 90}>
                  <li className="relative">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-ivory-50/10 text-gold-500">
                      {step.icon}
                    </span>
                    <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-gold-500">
                      Step {i + 1}
                    </p>
                    <h3 className="mt-1 font-serif text-xl font-semibold text-ivory-50">{step.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-ivory-200">{step.body}</p>
                  </li>
                </Reveal>
              ))}
            </ol>
            <div className="mt-12">
              <Link
                href="/plan/new"
                className="inline-flex items-center gap-2 rounded-lg bg-ivory-50 px-6 py-3 text-base font-medium text-plum-950 hover:bg-white"
              >
                Create your event
                <ArrowRight aria-hidden className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* Honesty note */}
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <Reveal>
            <div className="rounded-xl border border-ivory-200 bg-white p-5 text-sm leading-relaxed text-plum-700">
            <strong className="text-plum-900">What GatherWise doesn&apos;t do:</strong> it never
            claims to have contacted vendors, checked live availability, or verified prices.
            All costs are planning estimates — record real quotes in the vendor tracker as you
            collect them. Event details you enter are processed in your browser; if you enable
            AI features, brief details are sent to the configured AI provider to generate the
            plan. Without an API key, GatherWise runs in a clearly-labeled demo mode built from
            its own templates.
          </div>
          </Reveal>
        </section>
      </main>

      <footer className="border-t border-ivory-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-plum-500 sm:px-6">
          <p className="flex items-center gap-2">
            <Sparkles aria-hidden className="h-4 w-4 text-gold-600" />
            GatherWise — celebrations, planned thoughtfully.
          </p>
          <div className="flex gap-5">
            <Link href="/plan/new" className="hover:text-plum-900">Plan an event</Link>
            <Link href="/dashboard" className="hover:text-plum-900">My events</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
