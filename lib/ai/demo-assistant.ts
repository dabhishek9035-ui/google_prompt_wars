/**
 * Deterministic demo assistant.
 *
 * Answers common planning questions using ONLY the plan context the client
 * sent — no model involved. Used when no GEMINI_API_KEY is configured (and
 * labeled as such by the UI). Every number it quotes comes from the context.
 */

import { formatMoney } from "../currencies";
import { formatDisplayDate } from "../dates";
import { isGuestSensitiveCategory } from "../constants";
import type { BudgetProposal, ChatPlanContext, TaskProposal } from "../types";

export interface DemoAssistantResult {
  reply: string;
  proposal?: BudgetProposal | TaskProposal;
}

function pct(n: number): string {
  return `${Math.round(n)}%`;
}

function budgetOverview(ctx: ChatPlanContext): string {
  const { currency } = ctx.brief;
  const remaining = ctx.brief.totalBudgetMinor - ctx.budget.actualTotalMinor;
  return [
    `**${ctx.brief.name}** — ${formatDisplayDate(ctx.brief.eventDate)}, ${ctx.brief.guestCount} guests`,
    `Total budget: ${formatMoney(ctx.brief.totalBudgetMinor, currency)} · Planned across categories: ${formatMoney(ctx.budget.plannedTotalMinor, currency)} · Recorded spending: ${formatMoney(ctx.budget.actualTotalMinor, currency)} · Remaining: ${formatMoney(remaining, currency)}`,
    `Per guest: about ${formatMoney(Math.round(ctx.brief.totalBudgetMinor / Math.max(1, ctx.brief.guestCount)), currency)}`,
  ].join("\n");
}

function budgetCutReply(ctx: ChatPlanContext, cutPercent: number): DemoAssistantResult {
  const clamped = Math.min(50, Math.max(1, Math.round(cutPercent)));
  const factor = (100 - clamped) / 100;
  const { currency } = ctx.brief;
  const weights = ctx.budget.categories.map((c) => {
    const isContingency = /contingency|reserve|buffer/i.test(c.name);
    const percent = isContingency ? c.allocationPercent : c.allocationPercent * factor;
    return { categoryName: c.name, percent: Math.round(percent * 10) / 10 };
  });
  const examples = ctx.budget.categories
    .filter((c) => !/contingency|reserve|buffer/i.test(c.name))
    .sort((a, b) => b.plannedAmountMinor - a.plannedAmountMinor)
    .slice(0, 3)
    .map((c) => {
      const after = Math.round(c.plannedAmountMinor * factor);
      return `• ${c.name}: ${formatMoney(c.plannedAmountMinor, currency)} → ${formatMoney(after, currency)}`;
    })
    .join("\n");
  const freed = Math.round(ctx.brief.totalBudgetMinor * (clamped / 100));
  const reply = [
    `Here's a plan to free about **${formatMoney(freed, currency)}** (${pct(clamped)} of the budget) while keeping the contingency reserve intact:`,
    examples,
    `I've kept your contingency reserve unchanged — cutting safety buffers first is how plans break. Review the proposed new allocations and apply them if they look right; your recorded spending is never touched. Ways to make the cut real: trim the guest list, choose a weekday/off-peak slot, simplify decor to one statement element, and downgrade printed material to digital.`,
  ].join("\n\n");
  return { reply, proposal: { type: "budget_reallocation", summary: `Reduce non-contingency allocations by ${clamped}% to free about ${formatMoney(freed, currency)}.`, weights } };
}

function guestChangeReply(ctx: ChatPlanContext, newGuests: number | null): DemoAssistantResult {
  const { currency, guestCount } = ctx.brief;
  if (newGuests == null || newGuests === guestCount) {
    return {
      reply: `You currently have ${guestCount} guests at about ${formatMoney(Math.round(ctx.brief.totalBudgetMinor / Math.max(1, guestCount)), currency)} per guest. Tell me a number (e.g. "what if 30 more guests attend?") and I'll recalculate the impact.`,
    };
  }
  const perHeadBefore = Math.round(ctx.brief.totalBudgetMinor / guestCount);
  const perHeadAfter = Math.round(ctx.brief.totalBudgetMinor / newGuests);
  const sensitive = ctx.budget.categories.filter((c) => isGuestSensitiveCategory(c.name));
  const change = newGuests - guestCount;
  const lines = [
    `Going from ${guestCount} to **${newGuests} guests** moves your budget per guest from ${formatMoney(perHeadBefore, currency)} to ${formatMoney(perHeadAfter, currency)}.`,
  ];
  if (change > 0 && sensitive.length > 0) {
    lines.push(
      `These categories scale with headcount and will need review: ${sensitive.map((c) => `**${c.name}** (${formatMoney(c.plannedAmountMinor, currency)} planned)`).join(", ")}. Their amounts are not changed automatically — real per-head quotes decide the increase.`,
    );
  } else if (change < 0) {
    lines.push(
      `With fewer guests, watch for vendors with minimum billing — savings may be smaller than the headcount drop suggests.`,
    );
  }
  lines.push(
    `Also recheck: venue capacity, seating layout, transport seats and return-gift counts — all of these are headcount-driven.`,
  );
  return { reply: lines.join("\n\n") };
}

function urgentTasksReply(ctx: ChatPlanContext): DemoAssistantResult {
  const open = ctx.tasks.filter((t) => t.status !== "done");
  const overdue = open.filter((t) => t.isOverdue);
  const upcoming = open
    .filter((t) => !t.isOverdue)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 5);
  const lines: string[] = [];
  if (overdue.length > 0) {
    lines.push(
      `**Overdue (${overdue.length})** — catch up or reschedule explicitly:\n${overdue
        .slice(0, 4)
        .map((t) => `• ${t.title} (was due ${t.dueDate}, ${t.priority} priority)`)
        .join("\n")}`,
    );
  }
  if (upcoming.length > 0) {
    lines.push(
      `**Next up**\n${upcoming.map((t) => `• ${t.title} — due ${t.dueDate} (${t.priority})`).join("\n")}`,
    );
  }
  if (lines.length === 0) lines.push("Everything is done — enjoy the event! 🎉");
  return { reply: lines.join("\n\n") };
}

function weatherReply(ctx: ChatPlanContext): DemoAssistantResult {
  const outdoor = ctx.brief.venueType === "outdoor" || ctx.brief.venueType === "mixed";
  const lines = [
    outdoor
      ? `Your venue setting is **${ctx.brief.venueType}**, so a weather backup is essential:`
      : `Your venue is indoor (${ctx.brief.venueType}), so rain risk is low — but these habits still help:`,
    `• Hold a tented cover or indoor fallback option and confirm the vendor's weather policy in writing.\n• Set a go/no-go decision time (48-24 hours before) and tell vendors how they'll be notified.\n• Protect power and electronics; move sound equipment under cover.\n• If guests move indoors, recheck seating counts and buffet placement.`,
  ];
  const weatherRisk = ctx.risks.find((r) => /rain|weather/i.test(r.risk));
  if (weatherRisk) lines.push(`From your risk plan: ${weatherRisk.mitigation}`);
  return { reply: lines.join("\n") };
}

function risksReply(ctx: ChatPlanContext): DemoAssistantResult {
  if (ctx.risks.length === 0) return { reply: "No specific risks were recorded in this plan. Ask me about rain backups or vendor cancellations and I'll suggest contingencies." };
  return {
    reply: `**Your risk plan (${ctx.risks.length} items)**\n${ctx.risks
      .map((r) => `• **${r.risk}** — ${r.mitigation}`)
      .join("\n")}`,
  };
}

function ideasReply(ctx: ChatPlanContext): DemoAssistantResult {
  if (ctx.ideas.length === 0) return { reply: "No saved ideas yet — they're generated with the plan. Try regenerating or ask about a specific area (theme, food, activities)." };
  return {
    reply: `**Ideas that fit your event**\n${ctx.ideas
      .slice(0, 6)
      .map((i) => `• **${i.title}** (${i.category})`)
      .join("\n")}\n\nEach idea in the Ideas tab explains why it fits your type, budget and guest count, with a lower-cost alternative where relevant.`,
  };
}

function budgetStatusReply(ctx: ChatPlanContext): DemoAssistantResult {
  return { reply: budgetOverview(ctx) };
}

function firstStepsReply(ctx: ChatPlanContext): DemoAssistantResult {
  const urgent = urgentTasksReply(ctx);
  return {
    reply: `${budgetOverview(ctx)}\n\n**What to organize first**\nLock the venue and catering first — they anchor every other decision (dates, decor, timings). Then work outward: photography and entertainment, then invitations and final counts.\n\n${urgent.reply}`,
  };
}

export function buildDemoReply(question: string, ctx: ChatPlanContext): DemoAssistantResult {
  const q = question.toLowerCase();

  // Budget reduction intent with optional percentage.
  if (/(reduce|cut|save|trim|lower|shrink|free)/.test(q) && /budget|cost|spend|money|amount/.test(q)) {
    const match = q.match(/(\d{1,2})\s*%/);
    const defaultCut = q.match(/by\s+(\d{1,2})\b/);
    return budgetCutReply(ctx, match ? Number(match[1]) : defaultCut ? Number(defaultCut[1]) : 15);
  }

  // Guest-count change intent.
  if (/guest/.test(q)) {
    const more = q.match(/(\d{1,4})\s*(?:more|extra|additional)\s*guests?/);
    const to = q.match(/guests?\s*(?:to|count to|go up to)\s*(\d{1,4})/);
    if (more) return guestChangeReply(ctx, ctx.brief.guestCount + Number(more[1]));
    if (to) return guestChangeReply(ctx, Number(to[1]));
    if (/what if|increase|add/.test(q)) return guestChangeReply(ctx, ctx.brief.guestCount + 30);
    return guestChangeReply(ctx, null);
  }

  if (/(urgent|first|next|priorit|start with|do first)/.test(q)) return firstStepsReply(ctx);
  if (/(rain|weather|storm|outdoor backup)/.test(q)) return weatherReply(ctx);
  if (/(backup|contingency|what if|go wrong|risk)/.test(q)) return risksReply(ctx);
  if (/(theme|idea|decor|suggest|inspiration|food idea)/.test(q)) return ideasReply(ctx);
  if (/(budget|remaining|left|status|overview|summary)/.test(q)) return budgetStatusReply(ctx);

  return {
    reply: [
      `Here's where your plan stands:\n\n${budgetOverview(ctx)}`,
      `Try asking: "How can I reduce the budget by 15%?", "What should I organize first?", "What happens if 30 more guests attend?", "Suggest a rain backup plan."`,
      `Demo assistant answers come from your plan data using built-in rules. Configure GEMINI_API_KEY to enable open-ended AI answers.`,
    ].join("\n\n"),
  };
}

export const DEMO_ASSISTANT_NOTE =
  "Demo assistant (no AI key configured) — rule-based answers computed from your plan data. Set GEMINI_API_KEY for full AI answers.";
