import { describe, expect, it } from "vitest";
import {
  chatRequestSchema,
  eventBriefSchema,
  planDraftSchema,
  storedPlanSchema,
} from "@/lib/validation";
import { buildSamplePlan } from "@/lib/sample-plan";

const VALID_BRIEF = {
  id: "p1",
  name: "Test Party",
  type: "birthday",
  eventDate: "2026-12-01",
  durationHours: 4,
  city: "Mumbai",
  venueType: "indoor",
  guestCount: 50,
  totalBudgetMinor: 1_000_000,
  currency: "INR",
  style: "",
  priorities: [],
  dietaryNeeds: [],
  accessibilityNeeds: [],
  specialRequirements: "",
};

describe("eventBriefSchema", () => {
  it("accepts a valid brief", () => {
    const result = eventBriefSchema.safeParse(VALID_BRIEF);
    expect(result.success).toBe(true);
  });

  it("rejects impossible dates", () => {
    const result = eventBriefSchema.safeParse({ ...VALID_BRIEF, eventDate: "2026-02-30" });
    expect(result.success).toBe(false);
  });

  it("rejects zero or negative guest counts", () => {
    expect(eventBriefSchema.safeParse({ ...VALID_BRIEF, guestCount: 0 }).success).toBe(false);
    expect(eventBriefSchema.safeParse({ ...VALID_BRIEF, guestCount: -3 }).success).toBe(false);
  });

  it("rejects fractional guest counts", () => {
    expect(eventBriefSchema.safeParse({ ...VALID_BRIEF, guestCount: 50.5 }).success).toBe(false);
  });

  it("rejects negative budgets and unsupported currencies", () => {
    expect(eventBriefSchema.safeParse({ ...VALID_BRIEF, totalBudgetMinor: -1 }).success).toBe(false);
    expect(eventBriefSchema.safeParse({ ...VALID_BRIEF, currency: "XXX" }).success).toBe(false);
  });

  it("applies defaults for optional fields", () => {
    const result = eventBriefSchema.parse(VALID_BRIEF);
    expect(result.currency).toBe("INR");
    expect(result.priorities).toEqual([]);
  });

  it("rejects names over the length cap", () => {
    const result = eventBriefSchema.safeParse({ ...VALID_BRIEF, name: "x".repeat(121) });
    expect(result.success).toBe(false);
  });
});

describe("planDraftSchema", () => {
  it("accepts a minimal valid draft", () => {
    const draft = {
      summary: "A plan",
      budgetCategories: [
        { name: "Food", weight: 60, rationale: "Most important" },
        { name: "Decor", weight: 40, rationale: "Look" },
      ],
      tasks: [
        { title: "Book venue", dueDaysBefore: 30, priority: "high", category: "Venue" },
        { title: "Send invites", dueDaysBefore: 14, priority: "medium", category: "Invitations" },
        { title: "Confirm count", dueDaysBefore: 3, priority: "high", category: "Planning" },
      ],
    };
    expect(planDraftSchema.safeParse(draft).success).toBe(true);
  });

  it("rejects drafts with too few categories or tasks", () => {
    expect(
      planDraftSchema.safeParse({ summary: "x", budgetCategories: [{ name: "A", weight: 1 }], tasks: [] }).success,
    ).toBe(false);
  });

  it("rejects tasks due after the event or with bad priorities", () => {
    const base = {
      summary: "x",
      budgetCategories: [
        { name: "A", weight: 1 },
        { name: "B", weight: 2 },
      ],
    };
    expect(
      planDraftSchema.safeParse({
        ...base,
        tasks: [
          { title: "t", dueDaysBefore: -2, priority: "high" },
          { title: "t2", dueDaysBefore: 1, priority: "high" },
          { title: "t3", dueDaysBefore: 2, priority: "high" },
        ],
      }).success,
    ).toBe(false);
    expect(
      planDraftSchema.safeParse({
        ...base,
        tasks: [
          { title: "t", dueDaysBefore: 1, priority: "urgent" },
          { title: "t2", dueDaysBefore: 1, priority: "high" },
          { title: "t3", dueDaysBefore: 2, priority: "high" },
        ],
      }).success,
    ).toBe(false);
  });
});

describe("chatRequestSchema", () => {
  const plan = buildSamplePlan("2026-10-29");
  const context = {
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
      plannedTotalMinor: 400_000_000,
      actualTotalMinor: 0,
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
    vendors: [],
    risks: [],
    ideas: [],
  };

  it("accepts a valid chat request", () => {
    const result = chatRequestSchema.safeParse({
      context,
      messages: [{ role: "user", content: "How do I cut 15%?" }],
    });
    expect(result.success).toBe(true);
  });

  it("rejects empty message lists", () => {
    expect(chatRequestSchema.safeParse({ context, messages: [] }).success).toBe(false);
  });
});

describe("storedPlanSchema", () => {
  it("round-trips a valid saved plan", () => {
    const plan = buildSamplePlan("2026-10-29");
    const result = storedPlanSchema.safeParse(JSON.parse(JSON.stringify(plan)));
    expect(result.success).toBe(true);
  });

  it("rejects plans with negative expenses", () => {
    const plan = buildSamplePlan("2026-10-29");
    const bad = { ...plan, expenses: [{ id: "e", label: "x", amountMinor: -5, categoryId: plan.categories[0].id }] };
    expect(storedPlanSchema.safeParse(bad).success).toBe(false);
  });
});
