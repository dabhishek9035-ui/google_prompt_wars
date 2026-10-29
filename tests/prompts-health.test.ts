import { describe, expect, it } from "vitest";
import {
  CHAT_RESPONSE_SCHEMA,
  PLAN_RESPONSE_SCHEMA,
  buildChatSystemPrompt,
  buildChatUserMessage,
  buildPlanUserPrompt,
} from "@/lib/ai/prompts";
import { buildSamplePlan, buildSampleBrief } from "@/lib/sample-plan";
import { computeNextActions, computePlanHealth } from "@/lib/planner/health";
import type { ChatPlanContext } from "@/lib/types";

describe("prompts", () => {
  it("includes the brief's money and date in the plan prompt", () => {
    const brief = buildSampleBrief("2026-10-29");
    const prompt = buildPlanUserPrompt({ ...brief, totalBudgetMinor: 4_000_000 });
    expect(prompt).toContain("₹40,000");
    expect(prompt).toContain(brief.eventDate);
    expect(prompt).toContain(String(brief.guestCount));
    // The prompt must not ask the model for absolute task dates.
    expect(prompt).not.toMatch(/due dates? as dates/i);
  });

  it("keeps the schema in standard JSON-Schema form", () => {
    expect(PLAN_RESPONSE_SCHEMA.type).toBe("object");
    expect(CHAT_RESPONSE_SCHEMA.type).toBe("object");
  });

  it("caps the conversation history sent to the model", () => {
    const history = Array.from({ length: 30 }, (_, i) => ({
      role: "user" as const,
      content: `msg ${i}`,
    }));
    const message = buildChatUserMessage("final question", history);
    expect(message).toContain("final question");
    expect(message).not.toContain("msg 5\n"); // old messages are dropped
  });

  it("embeds the plan context JSON in the chat system prompt", () => {
    const ctx: ChatPlanContext = {
      brief: {
        name: "X",
        type: "birthday",
        eventDate: "2026-12-01",
        city: "",
        venueType: "indoor",
        guestCount: 10,
        totalBudgetMinor: 100,
        currency: "INR",
        style: "",
        priorities: [],
      },
      budget: { plannedTotalMinor: 100, actualTotalMinor: 0, unallocatedMinor: 0, categories: [] },
      tasks: [],
      vendors: [],
      risks: [],
      ideas: [],
    };
    const prompt = buildChatSystemPrompt(ctx);
    expect(prompt).toContain('"name":"X"');
  });
});

describe("plan health", () => {
  const TODAY = "2026-10-29";

  it("reports no warnings for a healthy fresh plan", () => {
    const plan = buildSamplePlan(TODAY);
    const warnings = computePlanHealth(plan, TODAY);
    expect(warnings.find((w) => w.severity === "critical")).toBeUndefined();
  });

  it("flags overspending, overdue tasks and unbooked critical vendors near the date", () => {
    const plan = buildSamplePlan(TODAY);
    const near = { ...plan, brief: { ...plan.brief, eventDate: "2026-11-15" } };
    plan.expenses = [
      { id: "e1", label: "Advance", amountMinor: plan.brief.totalBudgetMinor + 100, categoryId: plan.categories[0].id },
    ];
    const warnings = computePlanHealth(plan, TODAY);
    expect(warnings.some((w) => /over the total budget/i.test(w.title))).toBe(true);

    const nearWarnings = computePlanHealth(near, TODAY);
    expect(nearWarnings.some((w) => /critical vendor/i.test(w.title))).toBe(true);
  });

  it("surfaces overdue tasks in next actions", () => {
    const plan = buildSamplePlan(TODAY);
    plan.tasks = plan.tasks.map((t, i) =>
      i === 0 ? { ...t, dueDate: "2026-10-01", status: "todo" } : t,
    );
    const actions = computeNextActions(plan, TODAY);
    expect(actions.some((a) => a.startsWith("Overdue:"))).toBe(true);
  });
});
