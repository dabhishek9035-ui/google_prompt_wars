/**
 * Plan assembly: turn a validated brief + a plan draft (from the AI layer or
 * the template engine) into a complete, internally-consistent EventPlan.
 *
 * Every monetary and date value is computed here by deterministic code —
 * model output only contributes names, weights, descriptions and structure.
 */

import { allocateAmounts, normalizeWeightsTo100 } from "../budget";
import { computeDueDates, validateDependencies } from "../timeline";
import { newId } from "../utils";
import type { PlanDraft } from "../validation";
import type {
  BudgetCategory,
  EventBrief,
  EventIdea,
  EventPlan,
  PlanMeta,
  RiskItem,
  TimelineTask,
  VendorItem,
} from "../types";

export interface AssembleResult {
  plan: EventPlan;
  /** Dependency titles the draft referenced but could not be resolved. */
  unresolvedDependencies: string[];
  dependencyProblems: string[];
}

function dedupeName(name: string, taken: Set<string>): string {
  if (!taken.has(name.toLowerCase())) {
    taken.add(name.toLowerCase());
    return name;
  }
  let n = 2;
  while (taken.has(`${name} ${n}`.toLowerCase())) n += 1;
  const final = `${name} ${n}`;
  taken.add(final.toLowerCase());
  return final;
}

/**
 * Assemble a full plan. Throws only on programmer error (e.g. invalid brief —
 * callers validate first); malformed drafts are normalized defensively.
 */
export function assemblePlan(brief: EventBrief, draft: PlanDraft, meta: PlanMeta): AssembleResult {
  const now = new Date().toISOString();

  // 1. Budget: normalize weights to integer percentages summing to 100,
  //    then compute every planned amount deterministically.
  const percents = normalizeWeightsTo100(draft.budgetCategories.map((c) => c.weight));
  const takenNames = new Set<string>();
  const categories: BudgetCategory[] = draft.budgetCategories.map((c, i) => {
    const name = dedupeName(c.name.trim() || `Category ${i + 1}`, takenNames);
    return {
      id: newId("cat"),
      name,
      allocationPercent: percents[i],
      plannedAmountMinor: 0,
      rationale: c.rationale,
      isContingency: c.isContingency,
    };
  });
  const amounts = allocateAmounts(
    brief.totalBudgetMinor,
    categories.map((c) => c.allocationPercent),
  );
  for (let i = 0; i < categories.length; i += 1) categories[i].plannedAmountMinor = amounts[i];

  // 2. Timeline: relative offsets → calendar dates; dependency titles → ids.
  const tasks: TimelineTask[] = draft.tasks.map((t) => ({
    id: newId("task"),
    title: t.title.trim(),
    description: t.description,
    dueDaysBefore: Math.max(0, Math.round(t.dueDaysBefore)),
    dueDate: "",
    priority: t.priority,
    category: t.category || "Planning",
    status: "todo" as const,
    dependencies: [],
  }));
  const withDates = computeDueDates(brief.eventDate, tasks);
  const idByTitle = new Map(withDates.map((t) => [t.title.toLowerCase(), t.id]));
  const unresolvedDependencies: string[] = [];
  for (let i = 0; i < withDates.length; i += 1) {
    const task = withDates[i];
    for (const depTitle of draft.tasks[i].dependencies) {
      const depId = idByTitle.get(depTitle.trim().toLowerCase());
      if (depId && depId !== task.id) task.dependencies.push(depId);
      else if (!depId) unresolvedDependencies.push(depTitle);
    }
  }
  const dependencyProblems = validateDependencies(withDates);

  // 3. Vendors: generic service checklist with screening questions.
  const vendors: VendorItem[] = draft.vendorCategories.map((v) => ({
    id: newId("ven"),
    serviceType: v.serviceType,
    providerName: "",
    contact: "",
    status: "not_started" as const,
    notes: "",
    screeningQuestions: v.screeningQuestions,
  }));

  // 4. Ideas & risks.
  const ideas: EventIdea[] = draft.ideas.map((idea) => ({
    id: newId("idea"),
    category: idea.category,
    title: idea.title,
    explanation: idea.explanation,
    costImpact: idea.costImpact,
    lowerCostAlternative: idea.lowerCostAlternative,
  }));
  const risks: RiskItem[] = draft.risks.map((r) => ({
    id: newId("risk"),
    risk: r.risk,
    mitigation: r.mitigation,
    category: r.category,
  }));

  const plan: EventPlan = {
    schemaVersion: 1,
    id: brief.id,
    createdAt: now,
    updatedAt: now,
    brief,
    summary: draft.summary,
    assumptions: draft.assumptions,
    categories,
    expenses: [],
    tasks: withDates,
    vendors,
    ideas,
    risks,
    nextActions: draft.nextActions,
    messages: [],
    meta,
  };
  return { plan, unresolvedDependencies, dependencyProblems };
}
