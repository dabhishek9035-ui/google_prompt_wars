"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Cake,
  Check,
  Gem,
  GraduationCap,
  Heart,
  LoaderCircle,
  Sparkles,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { ToggleChips } from "@/components/wizard/ToggleChips";
import { CURRENCIES, DEFAULT_CURRENCY, formatMoney, majorToMinor } from "@/lib/currencies";
import { isValidDateStr, localTodayStr } from "@/lib/dates";
import { buildTemplateDraft } from "@/lib/planner/template";
import { assemblePlan } from "@/lib/planner/assemble";
import { clearWizardDraft, loadWizardDraft, savePlan, saveWizardDraft } from "@/lib/storage";
import { newId } from "@/lib/utils";
import { EVENT_TYPES } from "@/lib/constants";
import type { EventBrief, EventType, PlanApiResponse, VenueType } from "@/lib/types";

interface FormState {
  type: EventType;
  name: string;
  eventDate: string;
  durationHours: string;
  city: string;
  venueType: VenueType;
  guestCount: string;
  budgetMajor: string;
  currency: string;
  style: string;
  priorities: string[];
  dietaryNeeds: string[];
  accessibilityNeeds: string[];
  specialRequirements: string;
  ceremonyNotes: string;
  volunteerCount: string;
}

const EMPTY_FORM: FormState = {
  type: "birthday",
  name: "",
  eventDate: "",
  durationHours: "4",
  city: "",
  venueType: "undecided",
  guestCount: "",
  budgetMajor: "",
  currency: DEFAULT_CURRENCY,
  style: "",
  priorities: [],
  dietaryNeeds: [],
  accessibilityNeeds: [],
  specialRequirements: "",
  ceremonyNotes: "",
  volunteerCount: "",
};

const STEPS = ["The occasion", "The practicalities", "The vibe", "Review"] as const;

const TYPE_ICONS: Record<EventType, React.ReactNode> = {
  wedding: <Gem aria-hidden className="h-5 w-5" />,
  birthday: <Cake aria-hidden className="h-5 w-5" />,
  anniversary: <Heart aria-hidden className="h-5 w-5" />,
  college: <GraduationCap aria-hidden className="h-5 w-5" />,
  community: <Users aria-hidden className="h-5 w-5" />,
  other: <Sparkles aria-hidden className="h-5 w-5" />,
};

const PRIORITY_OPTIONS = ["Great food", "Beautiful decor", "Photography", "Music & entertainment", "Keeping costs low", "Comfort of elders", "Kids' activities", "Punctual schedule"];
const DIETARY_OPTIONS = ["Vegetarian", "Vegan", "Jain", "Halal", "Gluten-free", "Nut allergy", "No alcohol"];
const ACCESSIBILITY_OPTIONS = ["Wheelchair access", "Step-free venue", "Seating for elders", "Quiet room", "Sign language interpreter"];

type Errors = Partial<Record<keyof FormState, string>>;

function validateStep(step: number, form: FormState): Errors {
  const errors: Errors = {};
  if (step === 0) {
    if (!form.name.trim()) errors.name = "Give your event a name.";
    if (!form.eventDate) errors.eventDate = "Pick a date.";
    else if (!isValidDateStr(form.eventDate)) errors.eventDate = "Use a real calendar date.";
    else if (form.eventDate < localTodayStr()) errors.eventDate = "The date can't be in the past.";
    const hours = Number(form.durationHours);
    if (!Number.isInteger(hours) || hours < 1 || hours > 72) errors.durationHours = "Duration must be 1-72 hours.";
  }
  if (step === 1) {
    const guests = Number(form.guestCount);
    if (!form.guestCount.trim()) errors.guestCount = "Estimate the number of guests.";
    else if (!Number.isInteger(guests) || guests < 1 || guests > 5000) errors.guestCount = "Guests must be a whole number between 1 and 5,000.";
    const budget = Number(form.budgetMajor);
    if (!form.budgetMajor.trim()) errors.budgetMajor = "Enter your total budget.";
    else if (!Number.isFinite(budget) || budget <= 0) errors.budgetMajor = "Budget must be a positive amount.";
    else if (budget > 10_000_000_000) errors.budgetMajor = "That budget looks too large.";
    if (form.city.length > 80) errors.city = "City name is too long.";
  }
  return errors;
}

export function WizardForm() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // Restore an in-progress draft once on mount (client only).
  useEffect(() => {
    const draft = loadWizardDraft<FormState>();
    if (draft) setForm({ ...EMPTY_FORM, ...draft });
    setHydrated(true);
  }, []);

  // Persist progress so a refresh never loses input.
  useEffect(() => {
    if (hydrated) saveWizardDraft(form);
  }, [form, hydrated]);

  const today = useMemo(() => localTodayStr(), []);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const goNext = () => {
    const stepErrors = validateStep(step, form);
    setErrors(stepErrors);
    if (Object.keys(stepErrors).length === 0) setStep((s) => Math.min(3, s + 1));
  };

  const goBack = () => setStep((s) => Math.max(0, s - 1));

  const buildBrief = (): EventBrief => ({
    id: newId("plan"),
    name: form.name.trim(),
    type: form.type,
    eventDate: form.eventDate,
    durationHours: Math.max(1, Math.round(Number(form.durationHours) || 4)),
    city: form.city.trim(),
    venueType: form.venueType,
    guestCount: Math.round(Number(form.guestCount)),
    totalBudgetMinor: majorToMinor(Number(form.budgetMajor), form.currency),
    currency: form.currency,
    style: form.style.trim(),
    priorities: form.priorities,
    dietaryNeeds: form.dietaryNeeds,
    accessibilityNeeds: form.accessibilityNeeds,
    specialRequirements: form.specialRequirements.trim(),
    ...(form.type === "wedding" && form.ceremonyNotes.trim() ? { ceremonyNotes: form.ceremonyNotes.trim() } : {}),
    ...(form.type === "community" && form.volunteerCount.trim()
      ? { volunteerCount: Math.max(0, Math.round(Number(form.volunteerCount) || 0)) }
      : {}),
  });

  const submit = async () => {
    setSubmitting(true);
    setSubmitError(null);
    const brief = buildBrief();
    try {
      const res = await fetch("/api/plan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ brief }),
      });
      if (res.ok) {
        const data = (await res.json()) as PlanApiResponse;
        if (data.plan && data.plan.id) {
          savePlan(data.plan);
          clearWizardDraft();
          router.push(`/dashboard/${data.plan.id}`);
          return;
        }
        setSubmitError("The server returned an unexpected response. Please try again.");
      } else if (res.status === 429) {
        setSubmitError("You're generating plans too quickly. Wait a moment and try again.");
      } else {
        setSubmitError(`Plan generation failed (HTTP ${res.status}). Please try again.`);
      }
    } catch {
      // Network failure — degrade gracefully to a labeled template plan.
      const todayStr = localTodayStr();
      const draft = buildTemplateDraft(brief, todayStr);
      const { plan } = assemblePlan(brief, draft, {
        source: "template",
        sourceNote:
          "Offline template plan — the server couldn't be reached, so GatherWise built this from its own planning templates (not live AI).",
        generatedAt: new Date().toISOString(),
        fallbackReason: "Network error while contacting the plan service.",
      });
      savePlan(plan);
      clearWizardDraft();
      router.push(`/dashboard/${plan.id}`);
      return;
    }
    setSubmitting(false);
  };

  if (submitting) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-24 text-center" aria-live="polite" aria-busy="true">
        <LoaderCircle aria-hidden className="h-10 w-10 animate-spin text-plum-700" />
        <p className="font-serif text-xl font-semibold text-plum-900">Designing your plan…</p>
        <p className="text-sm text-plum-600">
          Building budget categories, a dated timeline, vendor checklists and ideas for{" "}
          {form.name || "your event"}.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      {/* Progress */}
      <ol className="mb-8 flex items-center gap-2" aria-label="Wizard progress">
        {STEPS.map((label, i) => (
          <li key={label} className="flex flex-1 items-center gap-2" aria-current={i === step ? "step" : undefined}>
            <span
              className={
                i < step
                  ? "flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sage-600 text-xs font-semibold text-white"
                  : i === step
                    ? "flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-plum-900 text-xs font-semibold text-ivory-50"
                    : "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-ivory-300 bg-white text-xs font-semibold text-plum-400"
              }
            >
              {i < step ? <Check aria-hidden className="h-3.5 w-3.5" /> : i + 1}
            </span>
            <span className={i === step ? "hidden text-sm font-medium text-plum-900 sm:block" : "hidden text-sm text-plum-500 sm:block"}>
              {label}
            </span>
            {i < STEPS.length - 1 && <span aria-hidden className="h-px flex-1 bg-ivory-300" />}
          </li>
        ))}
      </ol>

      <div className="rounded-xl border border-ivory-200 bg-white p-5 sm:p-7">
        <h1 className="font-serif text-2xl font-semibold text-plum-950">{STEPS[step]}</h1>
        <p className="mt-1 text-sm text-plum-500">
          {step === 0 && "What are we celebrating, and when?"}
          {step === 1 && "The numbers that shape every recommendation."}
          {step === 2 && "Optional preferences — skip anything that doesn't apply."}
          {step === 3 && "Check everything, then generate your plan."}
        </p>

        <div className="mt-6 space-y-5">
          {step === 0 && (
            <>
              <fieldset>
                <legend className="block text-sm font-medium text-plum-900">Event type</legend>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {EVENT_TYPES.map((t) => (
                    <button
                      key={t.value}
                      type="button"
                      aria-pressed={form.type === t.value}
                      onClick={() => set("type", t.value)}
                      className={
                        form.type === t.value
                          ? "flex flex-col items-center gap-1.5 rounded-xl border-2 border-plum-800 bg-plum-50 px-3 py-3 text-sm font-medium text-plum-900"
                          : "flex flex-col items-center gap-1.5 rounded-xl border border-ivory-300 bg-white px-3 py-3 text-sm text-plum-700 hover:border-plum-300"
                      }
                    >
                      <span className={form.type === t.value ? "text-plum-800" : "text-plum-400"}>
                        {TYPE_ICONS[t.value]}
                      </span>
                      {t.label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <Field label="Event name" error={errors.name}>
                {({ id, describedBy, invalid }) => (
                  <Input
                    id={id}
                    value={form.name}
                    onChange={(e) => set("name", e.target.value)}
                    placeholder={form.type === "wedding" ? "Meera & Rohan's Wedding" : "Aarav's 30th Birthday"}
                    maxLength={120}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                  />
                )}
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Event date" error={errors.eventDate}>
                  {({ id, describedBy, invalid }) => (
                    <Input
                      id={id}
                      type="date"
                      min={today}
                      value={form.eventDate}
                      onChange={(e) => set("eventDate", e.target.value)}
                      aria-describedby={describedBy}
                      aria-invalid={invalid}
                    />
                  )}
                </Field>
                <Field label="Approximate duration (hours)" error={errors.durationHours} optional>
                  {({ id, describedBy, invalid }) => (
                    <Input
                      id={id}
                      type="number"
                      min={1}
                      max={72}
                      value={form.durationHours}
                      onChange={(e) => set("durationHours", e.target.value)}
                      aria-describedby={describedBy}
                      aria-invalid={invalid}
                    />
                  )}
                </Field>
              </div>

              {form.type === "wedding" && (
                <Field
                  label="Ceremony & reception details"
                  optional
                  hint="Traditions, number of functions, baraat/entry timings — anything the plan should respect."
                >
                  {({ id, describedBy }) => (
                    <Textarea
                      id={id}
                      value={form.ceremonyNotes}
                      onChange={(e) => set("ceremonyNotes", e.target.value)}
                      aria-describedby={describedBy}
                    />
                  )}
                </Field>
              )}
            </>
          )}

          {step === 1 && (
            <>
              <Field label="City or location" optional hint="Used to tailor suggestions — never shared.">
                {({ id, describedBy, invalid }) => (
                  <Input
                    id={id}
                    value={form.city}
                    onChange={(e) => set("city", e.target.value)}
                    placeholder="Bengaluru"
                    maxLength={80}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                  />
                )}
              </Field>

              <fieldset>
                <legend className="block text-sm font-medium text-plum-900">Venue setting</legend>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(
                    [
                      ["indoor", "Indoor"],
                      ["outdoor", "Outdoor"],
                      ["mixed", "Both"],
                      ["undecided", "Not decided"],
                    ] as [VenueType, string][]
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={form.venueType === value}
                      onClick={() => set("venueType", value)}
                      className={
                        form.venueType === value
                          ? "rounded-xl border-2 border-plum-800 bg-plum-50 px-3 py-2.5 text-sm font-medium text-plum-900"
                          : "rounded-xl border border-ivory-300 bg-white px-3 py-2.5 text-sm text-plum-700 hover:border-plum-300"
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Expected guests" error={errors.guestCount}>
                  {({ id, describedBy, invalid }) => (
                    <Input
                      id={id}
                      type="number"
                      min={1}
                      max={5000}
                      value={form.guestCount}
                      onChange={(e) => set("guestCount", e.target.value)}
                      placeholder="80"
                      aria-describedby={describedBy}
                      aria-invalid={invalid}
                    />
                  )}
                </Field>
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <Field label="Total budget" error={errors.budgetMajor}>
                    {({ id, describedBy, invalid }) => (
                      <Input
                        id={id}
                        type="number"
                        min={1}
                        step="any"
                        value={form.budgetMajor}
                        onChange={(e) => set("budgetMajor", e.target.value)}
                        placeholder="40000"
                        aria-describedby={describedBy}
                        aria-invalid={invalid}
                      />
                    )}
                  </Field>
                  <Field label="Currency">
                    {({ id }) => (
                      <Select id={id} value={form.currency} onChange={(e) => set("currency", e.target.value)} className="w-28">
                        {Object.values(CURRENCIES).map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.code}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                </div>
              </div>

              {form.type === "community" && (
                <Field label="Volunteers available" optional hint="Helps plan rosters and task loads.">
                  {({ id }) => (
                    <Input
                      id={id}
                      type="number"
                      min={0}
                      max={2000}
                      value={form.volunteerCount}
                      onChange={(e) => set("volunteerCount", e.target.value)}
                      placeholder="12"
                    />
                  )}
                </Field>
              )}
            </>
          )}

          {step === 2 && (
            <>
              <Field label="Style or atmosphere" optional hint="e.g. traditional, minimal, garden party, retro Bollywood…">
                {({ id, describedBy }) => (
                  <Input
                    id={id}
                    value={form.style}
                    onChange={(e) => set("style", e.target.value)}
                    maxLength={300}
                    aria-describedby={describedBy}
                  />
                )}
              </Field>

              <ToggleChips
                legend="Top priorities"
                options={PRIORITY_OPTIONS}
                selected={form.priorities}
                onChange={(v) => set("priorities", v)}
              />
              <ToggleChips
                legend="Dietary needs"
                options={DIETARY_OPTIONS}
                selected={form.dietaryNeeds}
                onChange={(v) => set("dietaryNeeds", v)}
              />
              <ToggleChips
                legend="Accessibility needs"
                options={ACCESSIBILITY_OPTIONS}
                selected={form.accessibilityNeeds}
                onChange={(v) => set("accessibilityNeeds", v)}
              />

              <Field label="Special requirements" optional hint="Anything else the plan should account for.">
                {({ id, describedBy }) => (
                  <Textarea
                    id={id}
                    value={form.specialRequirements}
                    onChange={(e) => set("specialRequirements", e.target.value)}
                    maxLength={2000}
                    aria-describedby={describedBy}
                  />
                )}
              </Field>
            </>
          )}

          {step === 3 && (
            <ReviewStep form={form} />
          )}
        </div>

        {submitError && (
          <p role="alert" className="mt-5 rounded-lg border border-wine-100 bg-wine-100/50 px-4 py-3 text-sm text-wine-700">
            {submitError}
          </p>
        )}

        <div className="mt-7 flex items-center justify-between gap-3">
          <Button variant="ghost" onClick={goBack} disabled={step === 0}>
            <ArrowLeft aria-hidden className="h-4 w-4" />
            Back
          </Button>
          {step < 3 ? (
            <Button onClick={goNext}>
              Continue
              <ArrowRight aria-hidden className="h-4 w-4" />
            </Button>
          ) : (
            <Button onClick={submit} size="lg">
              <Sparkles aria-hidden className="h-4 w-4 text-gold-500" />
              Generate my plan
            </Button>
          )}
        </div>
      </div>

      <p className="mt-4 text-center text-xs text-plum-500">
        Prefer to look around first?{" "}
        <Link href="/" className="underline hover:text-plum-800">
          Back to home
        </Link>{" "}
        — or open the sample event from the landing page.
      </p>
    </div>
  );
}

function ReviewStep({ form }: { form: FormState }) {
  const budget = Number(form.budgetMajor) || 0;
  const rows: [string, string][] = [
    ["Type", EVENT_TYPES.find((t) => t.value === form.type)?.label ?? form.type],
    ["Name", form.name || "—"],
    ["Date", isValidDateStr(form.eventDate) ? form.eventDate : "—"],
    ["Duration", `${form.durationHours || "4"} hours`],
    ["City", form.city || "Not specified"],
    ["Venue", form.venueType === "undecided" ? "Not decided" : form.venueType],
    ["Guests", form.guestCount || "—"],
    ["Budget", budget > 0 ? formatMoney(majorToMinor(budget, form.currency), form.currency) : "—"],
    ["Style", form.style || "Not specified"],
    ["Priorities", form.priorities.join(", ") || "None yet"],
    ["Dietary", form.dietaryNeeds.join(", ") || "None"],
    ["Accessibility", form.accessibilityNeeds.join(", ") || "None"],
  ];
  if (form.type === "wedding" && form.ceremonyNotes.trim()) rows.splice(4, 0, ["Ceremony notes", form.ceremonyNotes]);
  if (form.type === "community" && form.volunteerCount.trim()) rows.splice(8, 0, ["Volunteers", form.volunteerCount]);

  return (
    <div>
      <dl className="divide-y divide-ivory-200 rounded-lg border border-ivory-200">
        {rows.map(([k, v]) => (
          <div key={k} className="flex gap-4 px-4 py-2.5 text-sm">
            <dt className="w-32 shrink-0 font-medium text-plum-500">{k}</dt>
            <dd className="min-w-0 break-words text-plum-900">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-xs leading-relaxed text-plum-500">
        The generated plan is a starting estimate — budget splits and dates are computed by
        GatherWise and stay fully editable. Nothing is sent to vendors, and no booking happens.
      </p>
    </div>
  );
}
