import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  clearWizardDraft,
  deletePlan,
  loadPlan,
  loadPlans,
  loadWizardDraft,
  savePlan,
  saveWizardDraft,
  STORAGE_KEY,
  WIZARD_DRAFT_KEY,
} from "@/lib/storage";
import { buildSamplePlan } from "@/lib/sample-plan";
import type { EventPlan } from "@/lib/types";

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  window.localStorage.clear();
});

describe("plan persistence", () => {
  it("saves and restores a valid plan intact", () => {
    const plan = buildSamplePlan("2026-10-29");
    savePlan(plan);
    const restored = loadPlan(plan.id);
    expect(restored).not.toBeNull();
    expect(restored?.id).toBe(plan.id);
    expect(restored?.categories).toEqual(plan.categories);
    expect(restored?.brief.name).toBe(plan.brief.name);
  });

  it("lists plans newest-updated first", () => {
    const a = { ...buildSamplePlan("2026-10-29"), id: "plan-a", updatedAt: "2026-10-01T00:00:00.000Z" };
    const b = { ...buildSamplePlan("2026-10-29"), id: "plan-b", updatedAt: "2026-10-15T00:00:00.000Z" };
    savePlan(a);
    savePlan(b);
    const { plans } = loadPlans();
    expect(plans.map((p) => p.id)).toEqual(["plan-b", "plan-a"]);
  });

  it("deletes plans", () => {
    const plan = buildSamplePlan("2026-10-29");
    savePlan(plan);
    deletePlan(plan.id);
    expect(loadPlan(plan.id)).toBeNull();
  });

  it("tolerates corrupted JSON without throwing", () => {
    window.localStorage.setItem(STORAGE_KEY, "{not json!!");
    expect(loadPlans()).toEqual({ plans: [], invalidCount: 0 });
    expect(loadPlan("x")).toBeNull();
  });

  it("counts invalid stored plans instead of throwing", () => {
    const plan = buildSamplePlan("2026-10-29");
    savePlan(plan);
    const raw = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}") as Record<string, unknown>;
    raw["garbage"] = { schemaVersion: 99, nonsense: true };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(raw));
    const { plans, invalidCount } = loadPlans();
    expect(plans.map((p) => p.id)).toEqual([plan.id]);
    expect(invalidCount).toBe(1);
  });

  it("returns null for a tampered plan that fails validation", () => {
    const plan = buildSamplePlan("2026-10-29");
    const tampered = { ...plan, brief: { ...plan.brief, guestCount: -50 } } as EventPlan;
    savePlan(tampered);
    expect(loadPlan(plan.id)).toBeNull();
  });
});

describe("wizard draft persistence", () => {
  it("saves, loads and clears a draft", () => {
    saveWizardDraft({ name: "Diwali party", step: 2 });
    expect(loadWizardDraft<{ name: string; step: number }>()).toEqual({ name: "Diwali party", step: 2 });
    clearWizardDraft();
    expect(loadWizardDraft()).toBeNull();
  });

  it("tolerates corrupted drafts", () => {
    window.localStorage.setItem(WIZARD_DRAFT_KEY, "][ broken");
    expect(loadWizardDraft()).toBeNull();
  });
});
