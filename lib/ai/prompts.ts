/**
 * Prompt construction for the Gemini planning engine.
 *
 * Prompts establish the contract: the model contributes structure, naming and
 * reasoning — never arithmetic or calendar dates, which the application
 * computes deterministically from allocation weights and day offsets.
 */

import { formatMoney } from "../currencies";
import { formatDisplayDate } from "../dates";
import type { ChatPlanContext, EventBrief } from "../types";
import { truncate } from "../utils";

/** JSON Schema (standard, lowercase types) describing the plan draft contract. */
export const PLAN_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string", description: "3-5 sentence plan summary in second person" },
    assumptions: {
      type: "array",
      items: { type: "string" },
      description: "Explicit assumptions and missing information, max 8",
    },
    budgetCategories: {
      type: "array",
      description: "6-10 budget categories with allocation WEIGHTS (not exact prices)",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          weight: {
            type: "number",
            description: "Relative allocation weight 0-100; the app normalizes the sum to 100",
          },
          rationale: { type: "string" },
          isContingency: { type: "boolean", description: "true for a contingency reserve category" },
        },
        required: ["name", "weight", "rationale"],
      },
    },
    tasks: {
      type: "array",
      description: "12-18 tasks covering the whole runway to event day",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          description: { type: "string" },
          dueDaysBefore: {
            type: "integer",
            description: "Days before the event date this task should be done; 0 = event day",
          },
          priority: { type: "string", enum: ["high", "medium", "low"] },
          category: { type: "string" },
          dependencies: {
            type: "array",
            items: { type: "string" },
            description: "Titles of other tasks in this list that must finish first",
          },
        },
        required: ["title", "dueDaysBefore", "priority", "category"],
      },
    },
    vendorCategories: {
      type: "array",
      description: "Generic service categories to book (never invented business names)",
      items: {
        type: "object",
        properties: {
          serviceType: { type: "string" },
          screeningQuestions: { type: "array", items: { type: "string" } },
        },
        required: ["serviceType", "screeningQuestions"],
      },
    },
    ideas: {
      type: "array",
      description: "5-10 personalized theme/decor/food/activity ideas with reasoning",
      items: {
        type: "object",
        properties: {
          category: { type: "string" },
          title: { type: "string" },
          explanation: { type: "string" },
          costImpact: { type: "string", enum: ["low", "medium", "high"] },
          lowerCostAlternative: { type: "string" },
        },
        required: ["title", "explanation", "costImpact", "category"],
      },
    },
    risks: {
      type: "array",
      description: "5-8 risks with concrete mitigations",
      items: {
        type: "object",
        properties: {
          risk: { type: "string" },
          mitigation: { type: "string" },
          category: { type: "string" },
        },
        required: ["risk", "mitigation"],
      },
    },
    nextActions: {
      type: "array",
      items: { type: "string" },
      description: "3-5 immediate next actions",
    },
  },
  required: ["summary", "assumptions", "budgetCategories", "tasks", "vendorCategories", "ideas", "risks", "nextActions"],
} as const;

export const PLAN_SYSTEM_INSTRUCTION = `You are GatherWise's senior event planner for Indian celebrations (weddings, birthdays, anniversaries, college and community events).

Hard rules:
- Output ONLY valid JSON matching the provided schema. No markdown, no commentary.
- You provide structure and reasoning, never arithmetic. Give allocation WEIGHTS (relative 0-100); the application normalizes them and computes all currency amounts.
- Give task deadlines as relative day offsets (dueDaysBefore); the application computes calendar dates. Never output absolute dates for tasks.
- Use generic vendor categories (e.g. "Venue", "Catering"). NEVER invent business names, contact details, availability, or claim to have checked prices. All cost guidance is an estimate the user must verify with real quotes.
- Respect stated dietary, cultural, accessibility and style preferences. If traditions matter, reflect what the user stated rather than assuming.
- Keep every string concise and specific to the inputs. No filler.

Planning guidance:
- 6-10 budget categories, including one contingency reserve category (typically 5-10%).
- 12-18 tasks spanning from now to event day, ordered by dueDaysBefore, with dependencies where they genuinely exist. If the event is under 3 weeks away, compress the schedule and say so in assumptions.
- Ideas must explain WHY they fit this event's type, guest count, budget, city, style and priorities.`;

export function buildPlanUserPrompt(brief: EventBrief): string {
  const budgetMajor = formatMoney(brief.totalBudgetMinor, brief.currency);
  const lines = [
    "Create the event plan for this brief. Respond with JSON only.",
    "",
    `Event name: ${brief.name}`,
    `Event type: ${brief.type}`,
    `Event date: ${brief.eventDate} (${formatDisplayDate(brief.eventDate)})`,
    `Duration: ~${brief.durationHours} hours`,
    `City: ${brief.city || "not specified"}`,
    `Venue setting: ${brief.venueType}`,
    `Guest count: ${brief.guestCount}`,
    `Total budget: ${budgetMajor} (${brief.currency}) — allocation weights must sum to roughly 100 relative units`,
    `Style/atmosphere: ${brief.style || "not specified"}`,
    `Priorities: ${brief.priorities.length ? brief.priorities.join("; ") : "not specified"}`,
    `Dietary needs: ${brief.dietaryNeeds.length ? brief.dietaryNeeds.join("; ") : "none stated"}`,
    `Accessibility needs: ${brief.accessibilityNeeds.length ? brief.accessibilityNeeds.join("; ") : "none stated"}`,
  ];
  if (brief.ceremonyNotes) lines.push(`Ceremony/reception notes: ${brief.ceremonyNotes}`);
  if (brief.volunteerCount != null) lines.push(`Volunteers available: ${brief.volunteerCount}`);
  if (brief.specialRequirements) lines.push(`Special requirements: ${brief.specialRequirements}`);
  return lines.join("\n");
}

/** JSON Schema for the chat reply (plain advice + optional structured proposal). */
export const CHAT_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    reply: { type: "string", description: "Helpful answer grounded in the provided plan context" },
    proposal: {
      anyOf: [
        {
          type: "object",
          properties: {
            type: { type: "string", enum: ["budget_reallocation"] },
            summary: { type: "string" },
            weights: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  categoryName: { type: "string" },
                  percent: { type: "number" },
                },
                required: ["categoryName", "percent"],
              },
            },
          },
          required: ["type", "summary", "weights"],
        },
        {
          type: "object",
          properties: {
            type: { type: "string", enum: ["add_task"] },
            title: { type: "string" },
            description: { type: "string" },
            dueDaysBefore: { type: "integer" },
            priority: { type: "string", enum: ["high", "medium", "low"] },
            category: { type: "string" },
          },
          required: ["type", "title", "dueDaysBefore", "priority", "category"],
        },
      ],
      description: "Optional concrete change the user can review and apply. Omit for pure advice.",
    },
  },
  required: ["reply"],
} as const;

export const CHAT_SYSTEM_INSTRUCTION = `You are GatherWise's planning assistant embedded in a user's event plan.

Hard rules:
- Ground every answer in the PLAN CONTEXT JSON provided. Quote its real numbers; never invent vendor names, availability or verified prices. Costs are estimates until the user confirms real quotes.
- You cannot book, message vendors, or change the plan directly. When you suggest a concrete change to budget allocations or a new task, return it via the optional "proposal" object so the UI can show it for explicit user approval. Otherwise omit "proposal".
- For a budget reallocation proposal, include EVERY budget category with a percent, summing to ≤ 100.
- Be concise: short paragraphs or tight bullet lists. Use the plan's currency symbol.
- If the user asks something the context cannot answer, say what's missing instead of guessing.`;

export function buildChatSystemPrompt(context: ChatPlanContext): string {
  return `${CHAT_SYSTEM_INSTRUCTION}\n\nPLAN CONTEXT (JSON):\n${JSON.stringify(context)}`;
}

/** Reduce conversation history to a compact, capped form for the model. */
export function buildChatUserMessage(
  question: string,
  history: { role: "user" | "assistant"; content: string }[],
): string {
  const trimmedHistory = history.slice(-8).map((m) => ({
    role: m.role,
    content: truncate(m.content, 1200),
  }));
  return [
    "CONVERSATION SO FAR (JSON, may be empty):",
    JSON.stringify(trimmedHistory),
    "",
    "CURRENT QUESTION:",
    truncate(question, 2000),
  ].join("\n");
}
