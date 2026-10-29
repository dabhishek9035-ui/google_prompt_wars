/**
 * Versioned localStorage persistence for saved plans.
 *
 * Defensive by design: reads validate every plan against the stored-plan
 * schema and drop invalid entries instead of crashing the app. Only plan
 * data is persisted — never API keys or secrets.
 */

import { storedPlanSchema } from "./validation";
import type { EventPlan } from "./types";

export const STORAGE_KEY = "gatherwise:plans:v1";
export const WIZARD_DRAFT_KEY = "gatherwise:wizard-draft:v1";

const MAX_PLANS = 20;

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function readRaw(): Record<string, unknown> {
  if (!isBrowser()) return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return {};
  } catch {
    // Corrupted JSON — start fresh rather than crash.
    return {};
  }
}

function writeRaw(map: Record<string, unknown>): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Storage may be full or blocked (private mode); the app keeps working
    // in memory. Swallow quietly — persistence is best-effort by design.
  }
}

export interface LoadPlansResult {
  plans: EventPlan[];
  invalidCount: number;
}

/** Load all saved plans, newest first. Invalid entries are counted, not thrown. */
export function loadPlans(): LoadPlansResult {
  const map = readRaw();
  const plans: EventPlan[] = [];
  let invalidCount = 0;
  for (const value of Object.values(map)) {
    const result = storedPlanSchema.safeParse(value);
    if (result.success) {
      plans.push(result.data as EventPlan);
    } else {
      invalidCount += 1;
    }
  }
  plans.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return { plans, invalidCount };
}

export function loadPlan(id: string): EventPlan | null {
  const map = readRaw();
  const result = storedPlanSchema.safeParse(map[id]);
  return result.success ? (result.data as EventPlan) : null;
}

export function savePlan(plan: EventPlan): void {
  const map = readRaw();
  map[plan.id] = plan;
  // Evict oldest plans beyond the cap so storage cannot grow unbounded.
  const entries = Object.entries(map);
  if (entries.length > MAX_PLANS) {
    entries.sort(
      (a, b) =>
        String((b[1] as EventPlan).updatedAt).localeCompare(String((a[1] as EventPlan).updatedAt)),
    );
    for (const [id] of entries.slice(MAX_PLANS)) delete map[id];
  }
  writeRaw(map);
}

export function deletePlan(id: string): void {
  const map = readRaw();
  delete map[id];
  writeRaw(map);
}

/** Wizard draft persistence so a refresh never loses form progress. */
export function saveWizardDraft(draft: unknown): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(WIZARD_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    /* best-effort */
  }
}

export function loadWizardDraft<T>(): T | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(WIZARD_DRAFT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function clearWizardDraft(): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.removeItem(WIZARD_DRAFT_KEY);
  } catch {
    /* best-effort */
  }
}
