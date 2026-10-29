/**
 * API route tests. The AI key is never set in the test environment, so these
 * exercise the demo/template paths end-to-end through the real handlers.
 * Module state (rate limiter) is reset between tests via dynamic imports.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

function jsonRequest(url: string, body: unknown): Request {
  return new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.7" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const VALID_BRIEF = {
  id: "test-1",
  name: "Diwali Community Night",
  type: "community",
  eventDate: "2026-12-12",
  durationHours: 5,
  city: "Jaipur",
  venueType: "outdoor",
  guestCount: 150,
  totalBudgetMinor: 2_000_000,
  currency: "INR",
  style: "Festive",
  priorities: ["Food"],
  dietaryNeeds: ["Vegetarian"],
  accessibilityNeeds: [],
  specialRequirements: "",
};

const VALID_CONTEXT = () => {
  // Minimal but schema-valid chat context.
  return {
    brief: {
      name: "Party",
      type: "birthday",
      eventDate: "2026-12-01",
      city: "",
      venueType: "indoor",
      guestCount: 20,
      totalBudgetMinor: 500_000,
      currency: "INR",
      style: "",
      priorities: [],
    },
    budget: {
      plannedTotalMinor: 500_000,
      actualTotalMinor: 0,
      unallocatedMinor: 0,
      categories: [
        { name: "Food", allocationPercent: 60, plannedAmountMinor: 300_000, actualSpentMinor: 0 },
        { name: "Decor", allocationPercent: 40, plannedAmountMinor: 200_000, actualSpentMinor: 0 },
      ],
    },
    tasks: [],
    vendors: [],
    risks: [],
    ideas: [],
  };
};

beforeEach(() => {
  vi.resetModules();
  delete process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_MODEL;
});

describe("POST /api/plan (demo mode)", () => {
  it("returns a template plan that reconciles to the total budget", async () => {
    const { POST } = await import("@/app/api/plan/route");
    const res = await POST(jsonRequest("http://localhost/api/plan", { brief: VALID_BRIEF }));
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      source: string;
      plan: {
        categories: { allocationPercent: number; plannedAmountMinor: number }[];
        tasks: { dueDate: string; dueDaysBefore: number }[];
        meta: { source: string; sourceNote: string };
      };
      sourceNote: string;
    };
    expect(data.source).toBe("template");
    expect(data.plan.meta.source).toBe("template");
    expect(data.sourceNote).toMatch(/template/i);
    const pctSum = data.plan.categories.reduce((a, c) => a + c.allocationPercent, 0);
    expect(pctSum).toBe(100);
    const amountSum = data.plan.categories.reduce((a, c) => a + c.plannedAmountMinor, 0);
    expect(amountSum).toBe(VALID_BRIEF.totalBudgetMinor);
    for (const task of data.plan.tasks) {
      const expected = new Date(
        Date.parse(`${VALID_BRIEF.eventDate}T00:00:00Z`) - task.dueDaysBefore * 86_400_000,
      )
        .toISOString()
        .slice(0, 10);
      expect(task.dueDate).toBe(expected);
    }
  });

  it("rejects invalid briefs with field errors", async () => {
    const { POST } = await import("@/app/api/plan/route");
    const res = await POST(
      jsonRequest("http://localhost/api/plan", { brief: { ...VALID_BRIEF, guestCount: -5 } }),
    );
    expect(res.status).toBe(400);
    const data = (await res.json()) as { error: { fieldErrors: Record<string, string> } };
    expect(data.error.fieldErrors["brief.guestCount"]).toBeTruthy();
  });

  it("rejects malformed JSON and oversized bodies", async () => {
    const { POST } = await import("@/app/api/plan/route");
    const bad = await POST(jsonRequest("http://localhost/api/plan", "{oops"));
    expect(bad.status).toBe(400);
    const huge = "x".repeat(300_000);
    const res = await POST(jsonRequest("http://localhost/api/plan", { brief: huge }));
    expect(res.status).toBe(413);
  });

  it("rate-limits after the per-window cap", async () => {
    const { POST } = await import("@/app/api/plan/route");
    const responses: number[] = [];
    for (let i = 0; i < 8; i += 1) {
      const res = await POST(jsonRequest("http://localhost/api/plan", { brief: VALID_BRIEF }));
      responses.push(res.status);
    }
    expect(responses.slice(0, 6).every((s) => s === 200)).toBe(true);
    expect(responses.slice(6)).toContain(429);
  });
});

describe("POST /api/chat (demo mode)", () => {
  it("answers from plan data with the template source label", async () => {
    const { POST } = await import("@/app/api/chat/route");
    const res = await POST(
      jsonRequest("http://localhost/api/chat", {
        context: VALID_CONTEXT(),
        messages: [{ role: "user", content: "How can I reduce the budget by 20%?" }],
      }),
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as { source: string; reply: string; proposal?: { type: string } };
    expect(data.source).toBe("template");
    expect(data.reply).toMatch(/20%/);
    expect(data.proposal?.type).toBe("budget_reallocation");
  });

  it("rejects invalid chat payloads", async () => {
    const { POST } = await import("@/app/api/chat/route");
    const res = await POST(
      jsonRequest("http://localhost/api/chat", { context: VALID_CONTEXT(), messages: [] }),
    );
    expect(res.status).toBe(400);
  });
});

describe("AI-failure fallback", () => {
  it("falls back to a template plan when the provider errors", async () => {
    process.env.GEMINI_API_KEY = "fake-key-for-test";
    vi.doMock("@/lib/ai/client", async (importOriginal) => {
      const actual = await importOriginal<typeof import("@/lib/ai/client")>();
      return {
        ...actual,
        getGeminiApiKey: () => "fake-key-for-test",
        callGeminiJson: async () => {
          throw Object.assign(new Error("boom"), { name: "ProviderBoom" });
        },
      };
    });
    const { POST } = await import("@/app/api/plan/route");
    const res = await POST(jsonRequest("http://localhost/api/plan", { brief: VALID_BRIEF }));
    expect(res.status).toBe(200);
    const data = (await res.json()) as { source: string; fallbackReason?: string };
    expect(data.source).toBe("template");
    expect(data.fallbackReason).toBeTruthy();
  });

  it("rejects model output that fails the draft schema and falls back", async () => {
    process.env.GEMINI_API_KEY = "fake-key-for-test";
    vi.doMock("@/lib/ai/client", async (importOriginal) => {
      const actual = await importOriginal<typeof import("@/lib/ai/client")>();
      return {
        ...actual,
        getGeminiApiKey: () => "fake-key-for-test",
        callGeminiJson: async () => ({ summary: "only a summary — missing required fields" }),
      };
    });
    const { POST } = await import("@/app/api/plan/route");
    const res = await POST(jsonRequest("http://localhost/api/plan", { brief: VALID_BRIEF }));
    expect(res.status).toBe(200);
    const data = (await res.json()) as { source: string; fallbackReason?: string };
    expect(data.source).toBe("template");
    expect(data.fallbackReason).toMatch(/unusable/i);
  });
});
