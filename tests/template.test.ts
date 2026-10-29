import { describe, expect, it } from "vitest";
import { buildSamplePlan, SAMPLE_PLAN_ID } from "@/lib/sample-plan";
import { buildTemplateDraft } from "@/lib/planner/template";
import { assemblePlan } from "@/lib/planner/assemble";
import { computeBudgetSummary } from "@/lib/budget";
import type { EventBrief } from "@/lib/types";

const BRIEF: EventBrief = {
  id: "test-plan",
  name: "Meera & Rohan's Wedding",
  type: "wedding",
  eventDate: "2027-03-14",
  durationHours: 6,
  city: "Pune",
  venueType: "mixed",
  guestCount: 120,
  totalBudgetMinor: 800_000_00, // ₹8,00,000
  currency: "INR",
  style: "Traditional with a modern touch",
  priorities: ["Great food", "Good photography"],
  dietaryNeeds: ["Vegetarian"],
  accessibilityNeeds: ["Wheelchair access for a grandparent"],
  specialRequirements: "Evening wedding, baraat starts at 6 pm.",
};

const TODAY = "2026-10-29";

function buildDraftPlan(brief: EventBrief) {
  const draft = buildTemplateDraft(brief, TODAY);
  return { draft, ...assemblePlan(brief, draft, {
    source: "template",
    sourceNote: "test",
    generatedAt: "2026-10-29T00:00:00.000Z",
  }) };
}

describe("template draft + assembly", () => {
  it("normalizes category percentages to sum to exactly 100", () => {
    const { plan } = buildDraftPlan(BRIEF);
    const sum = plan.categories.reduce((a, c) => a + c.allocationPercent, 0);
    expect(sum).toBe(100);
  });

  it("reconciles planned amounts exactly to the total budget", () => {
    const { plan } = buildDraftPlan(BRIEF);
    const sum = plan.categories.reduce((a, c) => a + c.plannedAmountMinor, 0);
    expect(sum).toBe(BRIEF.totalBudgetMinor);
  });

  it("computes every task dueDate from the event date minus dueDaysBefore", () => {
    const { plan } = buildDraftPlan(BRIEF);
    for (const task of plan.tasks) {
      const ms = Date.parse(`${plan.brief.eventDate}T00:00:00Z`) - task.dueDaysBefore * 86_400_000;
      const expected = new Date(ms).toISOString().slice(0, 10);
      expect(task.dueDate).toBe(expected);
    }
  });

  it("resolves dependency titles to real task ids", () => {
    const { plan, unresolvedDependencies } = buildDraftPlan(BRIEF);
    expect(unresolvedDependencies).toEqual([]);
    const ids = new Set(plan.tasks.map((t) => t.id));
    for (const task of plan.tasks) {
      for (const dep of task.dependencies) expect(ids.has(dep)).toBe(true);
    }
  });

  it("uses generic vendor categories with screening questions (no invented businesses)", () => {
    const { plan } = buildDraftPlan(BRIEF);
    expect(plan.vendors.length).toBeGreaterThan(3);
    for (const vendor of plan.vendors) {
      expect(vendor.providerName).toBe("");
      expect(vendor.screeningQuestions.length).toBeGreaterThan(0);
    }
  });

  it("adds a weather risk for outdoor/mixed venues", () => {
    const { plan } = buildDraftPlan(BRIEF);
    expect(plan.risks.some((r) => /rain|weather/i.test(r.risk))).toBe(true);
  });

  it("respects dietary needs in ideas/risks content", () => {
    const { plan } = buildDraftPlan(BRIEF);
    expect(plan.risks.some((r) => /dietary|Vegetarian/i.test(r.risk))).toBe(true);
  });

  it("produces a summary that mentions the budget", () => {
    const { plan } = buildDraftPlan(BRIEF);
    expect(plan.summary).toContain("₹8,00,000");
  });

  it("compresses schedules for near-term events", () => {
    const nearBrief = { ...BRIEF, eventDate: "2026-11-10" };
    const { plan } = buildDraftPlan(nearBrief);
    const maxDue = Math.max(...plan.tasks.map((t) => t.dueDaysBefore));
    expect(maxDue).toBeLessThanOrEqual(12); // event is 12 days out
    expect(plan.assumptions.some((a) => /compressed|short runway/i.test(a))).toBe(true);
  });
});

describe("budget summary on the assembled sample", () => {
  it("sample plan reconciles and carries the fixed sample id", () => {
    const plan = buildSamplePlan(TODAY);
    expect(plan.id).toBe(SAMPLE_PLAN_ID);
    const summary = computeBudgetSummary(plan.brief.totalBudgetMinor, plan.categories, plan.expenses, plan.brief.guestCount);
    expect(summary.plannedTotalMinor).toBe(plan.brief.totalBudgetMinor);
    expect(summary.actualTotalMinor).toBe(0);
    expect(plan.meta.source).toBe("template");
    expect(plan.meta.sourceNote).toMatch(/demo mode/i);
  });
});
