/**
 * Zod schemas for every trust boundary: wizard/API input, model output and
 * localStorage payloads. The same shapes are reused on client and server.
 */

import { z } from "zod";
import { isSupportedCurrency } from "./currencies";
import { isValidDateStr } from "./dates";

/** Zod 4 exposes issues via `error.issues`; shape them for API responses. */
export function fieldErrorsFromZod(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_root";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export const eventTypeSchema = z.enum([
  "wedding",
  "birthday",
  "anniversary",
  "college",
  "community",
  "other",
]);

export const venueTypeSchema = z.enum(["indoor", "outdoor", "mixed", "undecided"]);
export const prioritySchema = z.enum(["high", "medium", "low"]);
export const taskStatusSchema = z.enum(["todo", "in_progress", "done"]);
export const costImpactSchema = z.enum(["low", "medium", "high"]);
export const vendorStatusSchema = z.enum([
  "not_started",
  "researching",
  "contacted",
  "quoted",
  "booked",
  "declined",
]);

const isoDate = z
  .string()
  .refine((v) => isValidDateStr(v), { message: "Use a real calendar date in YYYY-MM-DD format" });

const shortText = (max: number, label: string) =>
  z.string().trim().max(max, `${label} must be at most ${max} characters`);

export const eventBriefSchema = z.object({
  id: z.string().min(1).max(64),
  name: shortText(120, "Event name").refine((v) => v.length > 0, "Event name is required"),
  type: eventTypeSchema,
  eventDate: isoDate,
  durationHours: z.number().int().min(1).max(72),
  city: shortText(80, "City").default(""),
  venueType: venueTypeSchema,
  guestCount: z
    .number()
    .int("Guest count must be a whole number")
    .min(1, "At least 1 guest")
    .max(5000, "Guest count must be at most 5,000"),
  totalBudgetMinor: z
    .number()
    .int("Budget must be an integer of minor units")
    .min(0, "Budget cannot be negative")
    .max(1_000_000_000_000, "Budget is unrealistically large"),
  currency: z
    .string()
    .refine((c) => isSupportedCurrency(c), "Unsupported currency")
    .default("INR"),
  style: shortText(300, "Style").default(""),
  priorities: z.array(shortText(120, "Priority")).max(20).default([]),
  dietaryNeeds: z.array(shortText(120, "Dietary need")).max(20).default([]),
  accessibilityNeeds: z.array(shortText(120, "Accessibility need")).max(20).default([]),
  specialRequirements: shortText(2000, "Special requirements").default(""),
  ceremonyNotes: shortText(500, "Ceremony notes").optional(),
  volunteerCount: z.number().int().min(0).max(2000).optional(),
});

export type EventBriefInput = z.input<typeof eventBriefSchema>;
export type EventBriefParsed = z.output<typeof eventBriefSchema>;

export const planRequestSchema = z.object({
  brief: eventBriefSchema,
});

/** Raw draft returned by the model (or template engine) before assembly. */
export const planDraftSchema = z.object({
  summary: shortText(2000, "Summary"),
  assumptions: z.array(shortText(400, "Assumption")).max(15).default([]),
  budgetCategories: z
    .array(
      z.object({
        name: shortText(80, "Category name"),
        weight: z.number().min(0).max(1000),
        rationale: shortText(600, "Rationale").default(""),
        isContingency: z.boolean().default(false),
      }),
    )
    .min(2, "Plan needs at least two budget categories")
    .max(20),
  tasks: z
    .array(
      z.object({
        title: shortText(160, "Task title"),
        description: shortText(800, "Task description").default(""),
        dueDaysBefore: z.number().int().min(0).max(365),
        priority: prioritySchema,
        category: shortText(80, "Task category").default("Planning"),
        dependencies: z.array(shortText(160, "Dependency title")).max(10).default([]),
      }),
    )
    .min(3, "Plan needs at least three tasks")
    .max(80),
  vendorCategories: z
    .array(
      z.object({
        serviceType: shortText(80, "Service type"),
        screeningQuestions: z.array(shortText(300, "Screening question")).max(10).default([]),
      }),
    )
    .max(15)
    .default([]),
  ideas: z
    .array(
      z.object({
        category: shortText(60, "Idea category").default("Theme"),
        title: shortText(160, "Idea title"),
        explanation: shortText(800, "Explanation").default(""),
        costImpact: costImpactSchema,
        lowerCostAlternative: shortText(400, "Lower-cost alternative").optional(),
      }),
    )
    .max(30)
    .default([]),
  risks: z
    .array(
      z.object({
        risk: shortText(300, "Risk"),
        mitigation: shortText(600, "Mitigation").default(""),
        category: shortText(60, "Risk category").default("General"),
      }),
    )
    .max(20)
    .default([]),
  nextActions: z.array(shortText(300, "Next action")).max(15).default([]),
});

export type PlanDraft = z.output<typeof planDraftSchema>;

export const budgetProposalSchema = z.object({
  type: z.literal("budget_reallocation"),
  summary: shortText(600, "Summary"),
  weights: z
    .array(z.object({ categoryName: shortText(80, "Category"), percent: z.number().min(0).max(100) }))
    .min(1)
    .max(20),
});

export const taskProposalSchema = z.object({
  type: z.literal("add_task"),
  title: shortText(160, "Task title"),
  description: shortText(800, "Description").optional(),
  dueDaysBefore: z.number().int().min(0).max(365),
  priority: prioritySchema,
  category: shortText(80, "Category").default("Planning"),
});

export const assistantProposalSchema = z.discriminatedUnion("type", [
  budgetProposalSchema,
  taskProposalSchema,
]);

export const chatRequestSchema = z.object({
  context: z.object({
    brief: z.object({
      name: shortText(120, "Event name"),
      type: eventTypeSchema,
      eventDate: isoDate,
      city: shortText(80, "City"),
      venueType: venueTypeSchema,
      guestCount: z.number().int().min(1).max(5000),
      totalBudgetMinor: z.number().int().min(0).max(1_000_000_000_000),
      currency: z.string().max(8),
      style: shortText(300, "Style"),
      priorities: z.array(shortText(120, "Priority")).max(20),
    }),
    budget: z.object({
      plannedTotalMinor: z.number().int().min(0),
      actualTotalMinor: z.number().int().min(0),
      unallocatedMinor: z.number().int().min(0),
      categories: z
        .array(
          z.object({
            name: shortText(80, "Category"),
            allocationPercent: z.number().min(0).max(100),
            plannedAmountMinor: z.number().int().min(0),
            actualSpentMinor: z.number().int().min(0),
          }),
        )
        .max(25),
    }),
    tasks: z
      .array(
        z.object({
          title: shortText(160, "Task title"),
          dueDate: z.string().max(10),
          dueDaysBefore: z.number().int(),
          priority: prioritySchema,
          status: taskStatusSchema,
          isOverdue: z.boolean(),
        }),
      )
      .max(80),
    vendors: z
      .array(
        z.object({
          serviceType: shortText(80, "Service type"),
          status: vendorStatusSchema,
          quotedAmountMinor: z.number().int().min(0).optional(),
        }),
      )
      .max(25),
    risks: z
      .array(z.object({ risk: shortText(300, "Risk"), mitigation: shortText(600, "Mitigation") }))
      .max(20),
    ideas: z.array(z.object({ category: shortText(60, "Category"), title: shortText(160, "Title") })).max(30),
  }),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: shortText(4000, "Message"),
      }),
    )
    .min(1, "At least one message is required")
    .max(24, "Conversation too long"),
});

export const chatResponseSchema = z.object({
  reply: shortText(6000, "Reply").refine((v) => v.length > 0, "Reply cannot be empty"),
  proposal: assistantProposalSchema.nullish(),
});

/** Validate a plan restored from localStorage (defensive against tampering/old versions). */
export const storedPlanSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string().min(1).max(64),
  createdAt: z.string().max(40),
  updatedAt: z.string().max(40),
  brief: eventBriefSchema,
  summary: shortText(2000, "Summary").default(""),
  assumptions: z.array(shortText(400, "Assumption")).max(15).default([]),
  categories: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        name: shortText(80, "Category"),
        allocationPercent: z.number().min(0).max(100),
        plannedAmountMinor: z.number().int().min(0),
        rationale: shortText(600, "Rationale").default(""),
        isContingency: z.boolean().default(false),
      }),
    )
    .max(25),
  expenses: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        label: shortText(160, "Expense label"),
        amountMinor: z.number().int().min(0).max(1_000_000_000_000),
        categoryId: z.string().min(1).max(64),
        date: isoDate.optional(),
      }),
    )
    .max(500)
    .default([]),
  tasks: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        title: shortText(160, "Task title"),
        description: shortText(800, "Description").default(""),
        dueDaysBefore: z.number().int().min(0).max(365),
        dueDate: z.string().max(10),
        priority: prioritySchema,
        category: shortText(80, "Category").default("Planning"),
        status: taskStatusSchema,
        dependencies: z.array(z.string().max(64)).max(10).default([]),
      }),
    )
    .max(80),
  vendors: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        serviceType: shortText(80, "Service type"),
        providerName: shortText(160, "Provider name").default(""),
        contact: shortText(300, "Contact").default(""),
        quotedAmountMinor: z.number().int().min(0).optional(),
        status: vendorStatusSchema,
        notes: shortText(1000, "Notes").default(""),
        screeningQuestions: z.array(shortText(300, "Question")).max(10).default([]),
      }),
    )
    .max(30),
  ideas: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        category: shortText(60, "Category").default("Theme"),
        title: shortText(160, "Title"),
        explanation: shortText(800, "Explanation").default(""),
        costImpact: costImpactSchema,
        lowerCostAlternative: shortText(400, "Lower-cost alternative").optional(),
      }),
    )
    .max(30),
  risks: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        risk: shortText(300, "Risk"),
        mitigation: shortText(600, "Mitigation").default(""),
        category: shortText(60, "Category").default("General"),
      }),
    )
    .max(20),
  nextActions: z.array(shortText(300, "Next action")).max(15).default([]),
  messages: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        role: z.enum(["user", "assistant"]),
        content: shortText(8000, "Message"),
        createdAt: z.string().max(40),
        proposal: assistantProposalSchema.optional(),
        proposalApplied: z.boolean().optional(),
      }),
    )
    .max(60)
    .default([]),
  meta: z.object({
    source: z.enum(["ai", "template"]),
    sourceNote: shortText(500, "Source note"),
    generatedAt: z.string().max(40),
    fallbackReason: shortText(500, "Fallback reason").optional(),
  }),
});
