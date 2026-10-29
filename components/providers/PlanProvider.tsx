"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { applyAllocations, normalizeWeightsTo100 } from "@/lib/budget";
import { computeDueDates } from "@/lib/timeline";
import { applyBudgetReallocation, replanForBudget, replanForDate, replanForGuests } from "@/lib/replanning";
import { savePlan } from "@/lib/storage";
import { localTodayStr } from "@/lib/dates";
import { newId } from "@/lib/utils";
import type {
  AssistantProposal,
  ChangeNote,
  EventPlan,
  Priority,
  TaskStatus,
  VendorStatus,
} from "@/lib/types";

export type TaskDraft = {
  title: string;
  description: string;
  dueDaysBefore: number;
  priority: Priority;
  category: string;
  dependencies: string[];
};

/** Pure helper: recompute every planned amount from current percentages. */
function withRecomputedAmounts(p: EventPlan): EventPlan {
  const categories = applyAllocations(
    p.brief.totalBudgetMinor,
    p.categories.map((c) => ({ ...c })),
  );
  return { ...p, categories };
}

/**
 * Central client state for a single event plan. Every mutation goes through
 * here so persistence, constraint-aware replanning (with change notes) and
 * derived recomputation stay in one place. Mutation callbacks read the plan
 * from the current render — all of them are user-initiated events.
 */
export interface PlanContextValue {
  plan: EventPlan;
  /** Server date is not known at SSR time; null until mounted. */
  today: string | null;
  changeNotes: ChangeNote[];
  dismissChangeNotes: () => void;
  replacePlan: (plan: EventPlan) => void;
  setTotalBudget: (totalBudgetMinor: number) => void;
  setGuestCount: (guestCount: number) => void;
  setEventDate: (eventDate: string) => void;
  patchBriefText: (patch: Partial<Pick<EventPlan["brief"], "name" | "city" | "style" | "specialRequirements" | "durationHours">>) => void;
  setCategoryPercent: (categoryId: string, percent: number) => void;
  renameCategory: (categoryId: string, name: string) => void;
  addCategory: (name: string) => void;
  removeCategory: (categoryId: string) => void;
  rebalanceTo100: () => void;
  addExpense: (label: string, amountMinor: number, categoryId: string, date?: string) => void;
  deleteExpense: (expenseId: string) => void;
  setTaskStatus: (taskId: string, status: TaskStatus) => void;
  addTask: (draft: TaskDraft) => string;
  updateTask: (taskId: string, patch: Partial<TaskDraft>) => void;
  deleteTask: (taskId: string) => void;
  addVendor: (serviceType: string) => void;
  updateVendor: (vendorId: string, patch: Partial<{ serviceType: string; providerName: string; contact: string; quotedAmountMinor?: number; status: VendorStatus; notes: string }>) => void;
  deleteVendor: (vendorId: string) => void;
  addMessage: (role: "user" | "assistant", content: string, proposal?: AssistantProposal) => string;
  markProposalApplied: (messageId: string) => void;
  applyBudgetProposal: (weights: { categoryName: string; percent: number }[]) => void;
  applyTaskProposal: (proposal: { title: string; description?: string; dueDaysBefore: number; priority: Priority; category: string }) => void;
}

const PlanContext = createContext<PlanContextValue | null>(null);

export function usePlan(): PlanContextValue {
  const ctx = useContext(PlanContext);
  if (!ctx) throw new Error("usePlan must be used within a PlanProvider");
  return ctx;
}

export function PlanProvider({
  initialPlan,
  children,
}: {
  initialPlan: EventPlan;
  planId?: string;
  children: React.ReactNode;
}) {
  const [plan, setPlan] = useState<EventPlan>(initialPlan);
  const [today, setToday] = useState<string | null>(null);
  const [changeNotes, setChangeNotes] = useState<ChangeNote[]>([]);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setToday(localTodayStr());
  }, []);

  // Debounced persistence: only plan data is persisted — never API keys.
  const planRef = useRef(plan);
  useEffect(() => {
    planRef.current = plan;
  }, [plan]);

  useEffect(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => savePlan(plan), 400);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [plan]);

  // Flush pending edits when the page is hidden, reloaded or the provider
  // unmounts — a fast reload after an edit must never lose it.
  useEffect(() => {
    const flush = () => savePlan(planRef.current);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
      flush();
    };
  }, []);

  const dismissChangeNotes = useCallback(() => setChangeNotes([]), []);

  const replacePlan = useCallback((next: EventPlan) => setPlan(next), []);

  const setTotalBudget = useCallback(
    (totalBudgetMinor: number) => {
      const { plan: next, notes } = replanForBudget(plan, totalBudgetMinor);
      setPlan(next);
      setChangeNotes(notes);
    },
    [plan],
  );

  const setGuestCount = useCallback(
    (guestCount: number) => {
      const { plan: next, notes } = replanForGuests(plan, guestCount);
      setPlan(next);
      setChangeNotes(notes);
    },
    [plan],
  );

  const setEventDate = useCallback(
    (eventDate: string) => {
      const t = today ?? localTodayStr();
      const { plan: next, notes } = replanForDate(plan, eventDate, t);
      setPlan(next);
      setChangeNotes(notes);
    },
    [plan, today],
  );

  const patchBriefText = useCallback(
    (patch: Partial<Pick<EventPlan["brief"], "name" | "city" | "style" | "specialRequirements" | "durationHours">>) => {
      setPlan((prev) => ({
        ...prev,
        brief: { ...prev.brief, ...patch },
        updatedAt: new Date().toISOString(),
      }));
    },
    [],
  );

  const setCategoryPercent = useCallback(
    (categoryId: string, percent: number) => {
      setPlan(
        withRecomputedAmounts({
          ...plan,
          categories: plan.categories.map((c) =>
            c.id === categoryId
              ? { ...c, allocationPercent: Math.min(100, Math.max(0, Math.round(percent))) }
              : c,
          ),
          updatedAt: new Date().toISOString(),
        }),
      );
    },
    [plan],
  );

  const renameCategory = useCallback(
    (categoryId: string, name: string) => {
      setPlan({
        ...plan,
        categories: plan.categories.map((c) => (c.id === categoryId ? { ...c, name } : c)),
        updatedAt: new Date().toISOString(),
      });
    },
    [plan],
  );

  const addCategory = useCallback(
    (name: string) => {
      setPlan(
        withRecomputedAmounts({
          ...plan,
          categories: [
            ...plan.categories,
            { id: newId("cat"), name, allocationPercent: 0, plannedAmountMinor: 0, rationale: "", isContingency: false },
          ],
          updatedAt: new Date().toISOString(),
        }),
      );
    },
    [plan],
  );

  const removeCategory = useCallback(
    (categoryId: string) => {
      setPlan(
        withRecomputedAmounts({
          ...plan,
          // Recorded expenses are never silently deleted with a category.
          categories: plan.categories.filter((c) => c.id !== categoryId),
          updatedAt: new Date().toISOString(),
        }),
      );
    },
    [plan],
  );

  const rebalanceTo100 = useCallback(() => {
    const percents = normalizeWeightsTo100(plan.categories.map((c) => c.allocationPercent));
    setPlan(
      withRecomputedAmounts({
        ...plan,
        categories: plan.categories.map((c, i) => ({ ...c, allocationPercent: percents[i] })),
        updatedAt: new Date().toISOString(),
      }),
    );
  }, [plan]);

  const addExpense = useCallback(
    (label: string, amountMinor: number, categoryId: string, date?: string) => {
      setPlan({
        ...plan,
        expenses: [...plan.expenses, { id: newId("exp"), label, amountMinor, categoryId, date }],
        updatedAt: new Date().toISOString(),
      });
    },
    [plan],
  );

  const deleteExpense = useCallback(
    (expenseId: string) => {
      setPlan({
        ...plan,
        expenses: plan.expenses.filter((e) => e.id !== expenseId),
        updatedAt: new Date().toISOString(),
      });
    },
    [plan],
  );

  const setTaskStatus = useCallback(
    (taskId: string, status: TaskStatus) => {
      setPlan({
        ...plan,
        tasks: plan.tasks.map((t) => (t.id === taskId ? { ...t, status } : t)),
        updatedAt: new Date().toISOString(),
      });
    },
    [plan],
  );

  const addTask = useCallback(
    (draft: TaskDraft): string => {
      const id = newId("task");
      const [task] = computeDueDates(plan.brief.eventDate, [{ id, ...draft, status: "todo" as const }]);
      setPlan({
        ...plan,
        tasks: [...plan.tasks, task],
        updatedAt: new Date().toISOString(),
      });
      return id;
    },
    [plan],
  );

  const updateTask = useCallback(
    (taskId: string, patch: Partial<TaskDraft>) => {
      setPlan({
        ...plan,
        tasks: plan.tasks.map((t) => {
          if (t.id !== taskId) return t;
          const merged = { ...t, ...patch };
          if (patch.dueDaysBefore !== undefined) {
            const [recomputed] = computeDueDates(plan.brief.eventDate, [
              { ...merged, dueDaysBefore: patch.dueDaysBefore },
            ]);
            return { ...merged, dueDate: recomputed.dueDate };
          }
          return merged;
        }),
        updatedAt: new Date().toISOString(),
      });
    },
    [plan],
  );

  const deleteTask = useCallback(
    (taskId: string) => {
      setPlan({
        ...plan,
        // Dependencies pointing at the deleted task are cleaned up explicitly.
        tasks: plan.tasks
          .filter((t) => t.id !== taskId)
          .map((t) => ({ ...t, dependencies: t.dependencies.filter((d) => d !== taskId) })),
        updatedAt: new Date().toISOString(),
      });
    },
    [plan],
  );

  const addVendor = useCallback(
    (serviceType: string) => {
      setPlan({
        ...plan,
        vendors: [
          ...plan.vendors,
          {
            id: newId("ven"),
            serviceType,
            providerName: "",
            contact: "",
            status: "not_started" as VendorStatus,
            notes: "",
            screeningQuestions: [],
          },
        ],
        updatedAt: new Date().toISOString(),
      });
    },
    [plan],
  );

  const updateVendor = useCallback<PlanContextValue["updateVendor"]>(
    (vendorId, patch) => {
      setPlan({
        ...plan,
        vendors: plan.vendors.map((v) => (v.id === vendorId ? { ...v, ...patch } : v)),
        updatedAt: new Date().toISOString(),
      });
    },
    [plan],
  );

  const deleteVendor = useCallback(
    (vendorId: string) => {
      setPlan({
        ...plan,
        vendors: plan.vendors.filter((v) => v.id !== vendorId),
        updatedAt: new Date().toISOString(),
      });
    },
    [plan],
  );

  const addMessage = useCallback(
    (role: "user" | "assistant", content: string, proposal?: AssistantProposal): string => {
      const id = newId("msg");
      setPlan({
        ...plan,
        messages: [...plan.messages, { id, role, content, createdAt: new Date().toISOString(), proposal }],
        updatedAt: new Date().toISOString(),
      });
      return id;
    },
    [plan],
  );

  const markProposalApplied = useCallback((messageId: string) => {
    setPlan((prev) => ({
      ...prev,
      messages: prev.messages.map((m) => (m.id === messageId ? { ...m, proposalApplied: true } : m)),
      updatedAt: new Date().toISOString(),
    }));
  }, []);

  const applyBudgetProposal = useCallback(
    (weights: { categoryName: string; percent: number }[]) => {
      const { plan: next, notes } = applyBudgetReallocation(plan, weights);
      setPlan(next);
      setChangeNotes(notes);
    },
    [plan],
  );

  const applyTaskProposal = useCallback(
    (proposal: { title: string; description?: string; dueDaysBefore: number; priority: Priority; category: string }) => {
      addTask({
        title: proposal.title,
        description: proposal.description ?? "",
        dueDaysBefore: proposal.dueDaysBefore,
        priority: proposal.priority,
        category: proposal.category,
        dependencies: [],
      });
      setChangeNotes([
        {
          id: newId("note"),
          severity: "info",
          title: "Task added from assistant suggestion",
          detail: `“${proposal.title}” was added to the Timeline after your confirmation.`,
        },
      ]);
    },
    [addTask],
  );

  const value = useMemo<PlanContextValue>(
    () => ({
      plan,
      today,
      changeNotes,
      dismissChangeNotes,
      replacePlan,
      setTotalBudget,
      setGuestCount,
      setEventDate,
      patchBriefText,
      setCategoryPercent,
      renameCategory,
      addCategory,
      removeCategory,
      rebalanceTo100,
      addExpense,
      deleteExpense,
      setTaskStatus,
      addTask,
      updateTask,
      deleteTask,
      addVendor,
      updateVendor,
      deleteVendor,
      addMessage,
      markProposalApplied,
      applyBudgetProposal,
      applyTaskProposal,
    }),
    [
      plan,
      today,
      changeNotes,
      dismissChangeNotes,
      replacePlan,
      setTotalBudget,
      setGuestCount,
      setEventDate,
      patchBriefText,
      setCategoryPercent,
      renameCategory,
      addCategory,
      removeCategory,
      rebalanceTo100,
      addExpense,
      deleteExpense,
      setTaskStatus,
      addTask,
      updateTask,
      deleteTask,
      addVendor,
      updateVendor,
      deleteVendor,
      addMessage,
      markProposalApplied,
      applyBudgetProposal,
      applyTaskProposal,
    ],
  );

  return <PlanContext.Provider value={value}>{children}</PlanContext.Provider>;
}

/** Load a plan by id from storage after mount (keeps localStorage out of SSR). */
export function usePlanLoader(planId: string): { plan: EventPlan | null; loading: boolean } {
  const [plan, setPlan] = useState<EventPlan | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    import("@/lib/storage").then(({ loadPlan }) => {
      if (!cancelled) {
        setPlan(loadPlan(planId));
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [planId]);

  return { plan, loading };
}
