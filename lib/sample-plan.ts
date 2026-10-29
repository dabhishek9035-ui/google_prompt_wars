/**
 * The built-in sample event used by the landing page's "See a sample plan"
 * and by demo mode. Built through the same template pipeline as any other
 * plan, with a fixed id so repeated visits reuse the same plan.
 */

import { buildTemplateDraft } from "./planner/template";
import { assemblePlan } from "./planner/assemble";
import { majorToMinor, DEFAULT_CURRENCY } from "./currencies";
import { localTodayStr } from "./dates";
import type { EventPlan } from "./types";

export const SAMPLE_PLAN_ID = "sample-aaravs-30th";

export function buildSampleBrief(today = localTodayStr()) {
  // Keep the sample 6 weeks out so the demo always has an actionable timeline.
  const sampleDate = addDaysStr(today, 42);
  return {
    id: SAMPLE_PLAN_ID,
    name: "Aarav's 30th Birthday",
    type: "birthday" as const,
    eventDate: sampleDate,
    durationHours: 5,
    city: "Bengaluru",
    venueType: "indoor" as const,
    guestCount: 80,
    totalBudgetMinor: majorToMinor(40000, DEFAULT_CURRENCY),
    currency: DEFAULT_CURRENCY,
    style: "Warm, festive, family-friendly",
    priorities: ["Great food", "Photogenic decor", "Music everyone enjoys"],
    dietaryNeeds: ["Vegetarian", "Jain"],
    accessibilityNeeds: [],
    specialRequirements:
      "Mixed-age crowd — grandparents to toddlers. Evening event, cake cutting at 8 pm.",
  };
}

function addDaysStr(iso: string, days: number): string {
  const ms = Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000;
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(
    d.getUTCDate(),
  ).padStart(2, "0")}`;
}

export function buildSamplePlan(today = localTodayStr()): EventPlan {
  const brief = buildSampleBrief(today);
  const draft = buildTemplateDraft(brief, today);
  const { plan } = assemblePlan(brief, draft, {
    source: "template",
    sourceNote:
      "Built-in sample plan (demo mode) — generated from GatherWise templates, not live AI. Configure GEMINI_API_KEY for AI-generated plans.",
    generatedAt: new Date().toISOString(),
  });
  return plan;
}
