/**
 * GatherWise canonical domain types.
 *
 * This module is the single source of truth for shared data shapes used by
 * the wizard, dashboard, API routes, AI layer and tests. Money is stored as
 * integers in the currency's *minor* unit (e.g. paise for INR) so that
 * allocations can reconcile to the smallest currency unit without float drift.
 */

export type EventType =
  | "wedding"
  | "birthday"
  | "anniversary"
  | "college"
  | "community"
  | "other";

export type VenueType = "indoor" | "outdoor" | "mixed" | "undecided";
export type Priority = "high" | "medium" | "low";
export type TaskStatus = "todo" | "in_progress" | "done";
export type CostImpact = "low" | "medium" | "high";
export type VendorStatus =
  | "not_started"
  | "researching"
  | "contacted"
  | "quoted"
  | "booked"
  | "declined";

/** What produced a plan: live AI, or the clearly-labeled built-in template. */
export type PlanSource = "ai" | "template";

export interface EventBrief {
  /** Plan id — identical to EventPlan.id. */
  id: string;
  name: string;
  type: EventType;
  /** ISO date-only string, "YYYY-MM-DD". */
  eventDate: string;
  durationHours: number;
  city: string;
  venueType: VenueType;
  guestCount: number;
  /** Total budget in minor units (paise/cents). */
  totalBudgetMinor: number;
  /** ISO 4217 currency code, e.g. "INR". */
  currency: string;
  style: string;
  priorities: string[];
  dietaryNeeds: string[];
  accessibilityNeeds: string[];
  specialRequirements: string;
  /** Wedding-only optional detail. */
  ceremonyNotes?: string;
  /** Community-event-only optional detail. */
  volunteerCount?: number;
}

export interface BudgetCategory {
  id: string;
  name: string;
  /** Integer 0-100. Percentages may sum to < 100 (remainder shown as unallocated). */
  allocationPercent: number;
  /** Computed by deterministic application logic, never by the model. */
  plannedAmountMinor: number;
  rationale: string;
  isContingency: boolean;
}

export interface Expense {
  id: string;
  label: string;
  amountMinor: number;
  categoryId: string;
  /** ISO date-only string when recorded. */
  date?: string;
}

export interface TimelineTask {
  id: string;
  title: string;
  description: string;
  /** Days before the event date the task should be done. Application code converts this to a calendar date. */
  dueDaysBefore: number;
  /** Computed deterministically from eventDate - dueDaysBefore. */
  dueDate: string;
  priority: Priority;
  category: string;
  status: TaskStatus;
  /** Ids of tasks that must complete before this one. */
  dependencies: string[];
}

export interface VendorItem {
  id: string;
  serviceType: string;
  /** Empty until the user shortlists a real supplier. Never invented by the app. */
  providerName: string;
  contact: string;
  quotedAmountMinor?: number;
  status: VendorStatus;
  notes: string;
  screeningQuestions: string[];
}

export interface EventIdea {
  id: string;
  category: string;
  title: string;
  explanation: string;
  costImpact: CostImpact;
  lowerCostAlternative?: string;
}

export interface RiskItem {
  id: string;
  risk: string;
  mitigation: string;
  category: string;
}

export interface BudgetProposal {
  type: "budget_reallocation";
  summary: string;
  /** Proposed allocation percentages per category name; normalized by application code before applying. */
  weights: { categoryName: string; percent: number }[];
}

export interface TaskProposal {
  type: "add_task";
  title: string;
  description?: string;
  dueDaysBefore: number;
  priority: Priority;
  category: string;
}

export type AssistantProposal = BudgetProposal | TaskProposal;

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  /** ISO timestamp. */
  createdAt: string;
  proposal?: AssistantProposal;
  /** Set once the user applies the proposal so it is never applied twice. */
  proposalApplied?: boolean;
}

export interface PlanMeta {
  source: PlanSource;
  /** Human-readable explanation of where the plan came from. */
  sourceNote: string;
  generatedAt: string;
  /** Present when a fallback occurred (e.g. AI unavailable). */
  fallbackReason?: string;
}

export interface EventPlan {
  schemaVersion: 1;
  id: string;
  createdAt: string;
  updatedAt: string;
  brief: EventBrief;
  summary: string;
  assumptions: string[];
  categories: BudgetCategory[];
  expenses: Expense[];
  tasks: TimelineTask[];
  vendors: VendorItem[];
  ideas: EventIdea[];
  risks: RiskItem[];
  nextActions: string[];
  messages: ChatMessage[];
  meta: PlanMeta;
}

/** A single explanation entry produced by deterministic replanning. */
export interface ChangeNote {
  id: string;
  severity: "info" | "warning" | "critical";
  title: string;
  detail: string;
}

/** Compact, size-capped projection of a plan sent to the chat API. */
export interface ChatPlanContext {
  brief: Pick<
    EventBrief,
    | "name"
    | "type"
    | "eventDate"
    | "city"
    | "venueType"
    | "guestCount"
    | "totalBudgetMinor"
    | "currency"
    | "style"
    | "priorities"
  >;
  budget: {
    plannedTotalMinor: number;
    actualTotalMinor: number;
    unallocatedMinor: number;
    categories: {
      name: string;
      allocationPercent: number;
      plannedAmountMinor: number;
      actualSpentMinor: number;
    }[];
  };
  tasks: {
    title: string;
    dueDate: string;
    dueDaysBefore: number;
    priority: Priority;
    status: TaskStatus;
    isOverdue: boolean;
  }[];
  vendors: { serviceType: string; status: VendorStatus; quotedAmountMinor?: number }[];
  risks: { risk: string; mitigation: string }[];
  ideas: { category: string; title: string }[];
}

export interface ChatRequestPayload {
  context: ChatPlanContext;
  /** Recent conversation, oldest first, capped. */
  messages: { role: "user" | "assistant"; content: string }[];
}

export interface ChatResponse {
  source: PlanSource;
  reply: string;
  proposal?: AssistantProposal;
  sourceNote: string;
}

export interface PlanApiResponse {
  source: PlanSource;
  plan: EventPlan;
  sourceNote: string;
  fallbackReason?: string;
}
