import { describe, expect, it } from "vitest";
import { buildDemoReply } from "@/lib/ai/demo-assistant";
import { buildSamplePlan } from "@/lib/sample-plan";
import type { ChatPlanContext } from "@/lib/types";

function makeContext(overrides: Partial<ChatPlanContext> = {}): ChatPlanContext {
  const plan = buildSamplePlan("2026-10-29");
  const base: ChatPlanContext = {
    brief: {
      name: plan.brief.name,
      type: plan.brief.type,
      eventDate: plan.brief.eventDate,
      city: plan.brief.city,
      venueType: plan.brief.venueType,
      guestCount: plan.brief.guestCount,
      totalBudgetMinor: plan.brief.totalBudgetMinor,
      currency: plan.brief.currency,
      style: plan.brief.style,
      priorities: plan.brief.priorities,
    },
    budget: {
      plannedTotalMinor: 4_000_000,
      actualTotalMinor: 500_000,
      unallocatedMinor: 0,
      categories: plan.categories.map((c) => ({
        name: c.name,
        allocationPercent: c.allocationPercent,
        plannedAmountMinor: c.plannedAmountMinor,
        actualSpentMinor: 0,
      })),
    },
    tasks: plan.tasks.map((t) => ({
      title: t.title,
      dueDate: t.dueDate,
      dueDaysBefore: t.dueDaysBefore,
      priority: t.priority,
      status: t.status,
      isOverdue: false,
    })),
    vendors: plan.vendors.map((v) => ({ serviceType: v.serviceType, status: v.status })),
    risks: plan.risks.map((r) => ({ risk: r.risk, mitigation: r.mitigation })),
    ideas: plan.ideas.map((i) => ({ category: i.category, title: i.title })),
  };
  return { ...base, ...overrides };
}

describe("buildDemoReply", () => {
  it("proposes a budget reallocation for a cut request, preserving contingency", () => {
    const ctx = makeContext();
    const { reply, proposal } = buildDemoReply("How can I reduce the budget by 15%?", ctx);
    expect(reply).toMatch(/15%/);
    expect(proposal?.type).toBe("budget_reallocation");
    if (proposal?.type === "budget_reallocation") {
      const total = proposal.weights.reduce((a, w) => a + w.percent, 0);
      expect(total).toBeLessThanOrEqual(100);
      const contingency = proposal.weights.find((w) => /contingency/i.test(w.categoryName));
      const original = ctx.budget.categories.find((c) => /contingency/i.test(c.name));
      expect(contingency?.percent).toBe(original?.allocationPercent);
    }
  });

  it("quantifies per-guest impact for a guest increase", () => {
    const ctx = makeContext();
    const { reply } = buildDemoReply("What happens if 30 more guests attend?", ctx);
    expect(reply).toMatch(/110 guests/);
    expect(reply).toMatch(/per guest/i);
    expect(reply).toMatch(/Catering/i);
  });

  it("lists overdue tasks as most urgent", () => {
    const ctx = makeContext();
    ctx.tasks = [
      { title: "Overdue one", dueDate: "2026-10-01", dueDaysBefore: 40, priority: "high", status: "todo", isOverdue: true },
      { title: "Upcoming one", dueDate: "2026-11-05", dueDaysBefore: 7, priority: "high", status: "todo", isOverdue: false },
    ];
    const { reply } = buildDemoReply("What should I organize first?", ctx);
    expect(reply).toContain("Overdue one");
    expect(reply).toContain("Upcoming one");
  });

  it("answers rain questions with a backup plan", () => {
    const ctx = makeContext({ brief: { ...makeContext().brief, venueType: "outdoor" } });
    const { reply } = buildDemoReply("What should my backup plan be if it rains?", ctx);
    expect(reply).toMatch(/backup|tent|indoor/i);
  });

  it("never invents provider names", () => {
    const ctx = makeContext();
    for (const question of [
      "Suggest three themes within my budget.",
      "How do I reduce the total budget by 15%?",
      "Which tasks are most urgent?",
    ]) {
      const { reply } = buildDemoReply(question, ctx);
      expect(reply.toLowerCase()).not.toMatch(/pvt\.?\s*ltd|and\s+sons|enterprise\b/);
    }
  });

  it("falls back to a helpful overview for unknown questions", () => {
    const { reply } = buildDemoReply("What is the meaning of life?", makeContext());
    expect(reply).toMatch(/plan stands/i);
    expect(reply).toMatch(/Demo assistant/i);
  });
});
