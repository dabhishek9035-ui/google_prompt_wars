import type { CostImpact, EventType, Priority, TaskStatus, VendorStatus } from "./types";

export const EVENT_TYPES: { value: EventType; label: string; icon: string }[] = [
  { value: "wedding", label: "Wedding", icon: "rings" },
  { value: "birthday", label: "Birthday", icon: "cake" },
  { value: "anniversary", label: "Anniversary", icon: "heart" },
  { value: "college", label: "College event", icon: "cap" },
  { value: "community", label: "Community gathering", icon: "people" },
  { value: "other", label: "Something else", icon: "sparkles" },
];

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  wedding: "Wedding",
  birthday: "Birthday",
  anniversary: "Anniversary",
  college: "College event",
  community: "Community gathering",
  other: "Celebration",
};

export const VENUE_TYPE_LABELS: Record<string, string> = {
  indoor: "Indoor",
  outdoor: "Outdoor",
  mixed: "Indoor + outdoor",
  undecided: "Not decided yet",
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  high: "High",
  medium: "Medium",
  low: "Low",
};

export const PRIORITY_ORDER: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
};

export const VENDOR_STATUS_LABELS: Record<VendorStatus, string> = {
  not_started: "Not started",
  researching: "Researching",
  contacted: "Contacted",
  quoted: "Quoted",
  booked: "Booked",
  declined: "Declined",
};

export const COST_IMPACT_LABELS: Record<CostImpact, string> = {
  low: "Low cost impact",
  medium: "Medium cost impact",
  high: "High cost impact",
};

/** Categories whose cost typically moves with the guest count. */
export const GUEST_SENSITIVE_KEYWORDS = [
  "catering",
  "food",
  "menu",
  "cake",
  "beverage",
  "bar",
  "seating",
  "table",
  "chair",
  "rental",
  "crockery",
  "transport",
  "return gift",
  "giveaway",
  "favour",
  "invitations",
  "venue",
];

export function isGuestSensitiveCategory(name: string): boolean {
  const lower = name.toLowerCase();
  return GUEST_SENSITIVE_KEYWORDS.some((k) => lower.includes(k));
}
