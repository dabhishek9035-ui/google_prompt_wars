/**
 * Component tests for the most behavior-critical panels.
 * Each test mounts a real PlanProvider with a fixed sample plan.
 */

import { render, screen, waitFor, cleanup, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi, beforeAll } from "vitest";
import { PlanProvider } from "@/components/providers/PlanProvider";
import { BudgetPanel } from "@/components/budget/BudgetPanel";
import { TimelinePanel } from "@/components/timeline/TimelinePanel";
import { WizardForm } from "@/components/wizard/WizardForm";
import { AssistantPanel } from "@/components/assistant/AssistantPanel";
import { buildSamplePlan } from "@/lib/sample-plan";
import { formatDisplayDate } from "@/lib/dates";
import type { EventPlan } from "@/lib/types";

// Vitest runs with globals:false, so Testing Library's automatic cleanup
// never registers — do it explicitly to keep tests isolated.
afterEach(() => {
  cleanup();
});

beforeAll(() => {
  // jsdom lacks ResizeObserver, which Recharts needs even when the chart
  // itself is mocked out of individual tests.
  globalThis.ResizeObserver =
    globalThis.ResizeObserver ??
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
});

vi.mock("@/components/budget/BudgetChart", () => ({
  default: () => <div data-testid="budget-chart-mock" />,
}));

// The wizard uses the Next App Router; components tests don't mount one.
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

function renderWithPlan(ui: React.ReactNode, plan: EventPlan) {
  return render(<PlanProvider initialPlan={plan}>{ui}</PlanProvider>);
}

function freshPlan(): EventPlan {
  return buildSamplePlan("2026-10-29");
}

describe("BudgetPanel", () => {
  it("lists categories with planned amounts and percent inputs", async () => {
    const plan = freshPlan();
    renderWithPlan(<BudgetPanel />, plan);
    // Total appears in the header button and in the "Planned" stat.
    expect(screen.getAllByText(formatTotal(plan.brief.totalBudgetMinor)).length).toBeGreaterThanOrEqual(1);
    const firstPercent = plan.categories[0];
    expect(screen.getByDisplayValue(String(firstPercent.allocationPercent))).toBeInTheDocument();
    // The chart loads through next/dynamic — wait for the mocked module.
    expect(await screen.findByTestId("budget-chart-mock")).toBeInTheDocument();
  });

  it("recalculates the planned amount immediately when a percentage changes", async () => {
    const plan = freshPlan();
    const user = userEvent.setup();
    renderWithPlan(<BudgetPanel />, plan);
    const category = plan.categories[0];
    const input = screen.getByLabelText(new RegExp(`allocation percent for ${escapeRe(category.name)}`, "i"));
    await user.clear(input);
    await user.type(input, "50");
    // Planned amount for the category (and possibly the savings note) shows the new value.
    expect(screen.getAllByText(formatTotal(Math.round((plan.brief.totalBudgetMinor * 50) / 100))).length).toBeGreaterThanOrEqual(1);
    expect(input).toHaveDisplayValue("50");
  });

  it("adds a category and records an expense that counts as actual spending", async () => {
    const plan = freshPlan();
    const user = userEvent.setup();
    renderWithPlan(<BudgetPanel />, plan);

    await user.type(screen.getByLabelText(/new category name/i), "Gifts");
    await user.click(screen.getByRole("button", { name: /^add category$/i }));
    expect(screen.getAllByLabelText(/allocation percent for/i).length).toBe(plan.categories.length + 1);

    // Record an expense against the first category
    const category = plan.categories[0];
    await user.selectOptions(screen.getByLabelText(/expense category/i), category.id);
    await user.type(screen.getByLabelText(/expense description/i), "Venue advance");
    await user.type(screen.getByLabelText(/^expense amount$/i), "2500");
    await user.click(screen.getByRole("button", { name: /^record$/i }));

    await waitFor(() => {
      expect(screen.getByText("Venue advance")).toBeInTheDocument();
    });
    // 2500 INR = 250000 paise appears in the expense row and the category's
    // "Recorded" column.
    expect(screen.getAllByText(formatTotal(250_000)).length).toBeGreaterThanOrEqual(1);
  });
});

describe("TimelinePanel", () => {
  it("marks a task done and updates the progress count", async () => {
    const plan = freshPlan();
    const user = userEvent.setup();
    renderWithPlan(<TimelinePanel />, plan);
    const before = `${plan.tasks.filter((t) => t.status === "done").length} of ${plan.tasks.length} done`;
    expect(screen.getByText(before)).toBeInTheDocument();

    const firstTask = plan.tasks[0];
    await user.click(screen.getByRole("checkbox", { name: new RegExp(`Mark “${escapeRe(firstTask.title)}” done`) }));
    expect(
      screen.getByText(
        `${plan.tasks.filter((t) => t.status === "done").length + 1} of ${plan.tasks.length} done`,
      ),
    ).toBeInTheDocument();
  });

  it("adds a task through the dialog with a computed due date", async () => {
    const plan = freshPlan();
    const user = userEvent.setup();
    renderWithPlan(<TimelinePanel />, plan);
    await user.click(screen.getByRole("button", { name: /add task/i }));

    await user.type(screen.getByLabelText(/^title$/i), "Order party favours");
    const daysInput = screen.getByLabelText(/due \(days before event\)/i);
    await user.clear(daysInput);
    await user.type(daysInput, "9");
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: /^add task$/i }));

    expect(screen.getAllByText("Order party favours").length).toBeGreaterThanOrEqual(1);
    const expectedDate = formatDisplayDate(isoShift(plan.brief.eventDate, 9));
    expect(screen.getAllByText(new RegExp(escapeRe(expectedDate))).length).toBeGreaterThan(0);
  });
});

describe("WizardForm", () => {
  it("blocks continuation and explains errors when required fields are empty", async () => {
    const user = userEvent.setup();
    render(<WizardForm />);
    await user.click(screen.getByRole("button", { name: /continue/i }));
    expect(screen.getByText(/give your event a name/i)).toBeInTheDocument();
    expect(screen.getByText(/pick a date/i)).toBeInTheDocument();
    // Still on step 1
    expect(screen.getByRole("heading", { name: /the occasion/i })).toBeInTheDocument();
  });

  it("advances to practicalities after valid step-1 input", async () => {
    const user = userEvent.setup();
    render(<WizardForm />);
    await user.type(screen.getByLabelText(/event name/i), "Test Party");
    await user.type(screen.getByLabelText(/event date/i), "2027-06-01");
    await user.click(screen.getByRole("button", { name: /continue/i }));
    expect(screen.getByRole("heading", { name: /the practicalities/i })).toBeInTheDocument();
  });
});

describe("AssistantPanel proposal flow", () => {
  it("shows the assistant reply, previews the proposal, and applies it after confirmation", async () => {
    const plan = freshPlan();
    const user = userEvent.setup();
    const firstCategory = plan.categories[0];

    const weights = plan.categories.map((c, i) => ({
      categoryName: c.name,
      percent: i === 0 ? 50 : Math.max(0, Math.round(c.allocationPercent / 2)),
    }));

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            source: "template",
            reply: "Here is a suggested **reallocation** for your review.",
            proposal: { type: "budget_reallocation", summary: "Trim decor, boost venue.", weights },
            sourceNote: "Demo assistant",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      ) as unknown as typeof fetch,
    );

    renderWithPlan(
      <>
        <AssistantPanel />
        <BudgetPanel />
      </>,
      plan,
    );

    await user.type(screen.getByLabelText(/ask the planning assistant/i), "Cut my budget");
    await user.click(screen.getByRole("button", { name: /send/i }));

    expect(await screen.findByText(/for your review/i)).toBeInTheDocument();
    expect(screen.getByText(/proposed budget reallocation/i)).toBeInTheDocument();

    // Nothing applied yet: the old percentage is still in the budget table.
    expect(screen.getByDisplayValue(String(firstCategory.allocationPercent))).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /apply reallocation/i }));
    expect(await screen.findByText(/applied —/i)).toBeInTheDocument();

    // Budget table now reflects the proposed percentage for the first category.
    await waitFor(() => {
      expect(screen.getByDisplayValue("50")).toBeInTheDocument();
    });
  });
});

/* ------------------------------ helpers ------------------------------ */

function formatTotal(minor: number): string {
  // Mirror the INR formatting used by formatMoney for whole rupees.
  const s = String(Math.round(minor / 100));
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3);
  const grouped = rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + last3 : last3;
  return `₹${grouped}`;
}

function isoShift(iso: string, days: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
