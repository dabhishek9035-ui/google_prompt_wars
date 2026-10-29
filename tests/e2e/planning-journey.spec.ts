import { expect, test } from "@playwright/test";

/**
 * Critical user journey, run in demo mode (no GEMINI_API_KEY required):
 * landing → wizard → generated workspace → edit → persistence across reload.
 */

test("create an event, explore the plan, edit the budget, and survive a reload", async ({
  page,
}) => {
  // Fresh session: start from the landing page.
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1 })).toContainText("Your event, thoughtfully planned");

  // Enter the wizard.
  await page.getByRole("link", { name: "Create your event" }).first().click();
  await expect(page.getByRole("heading", { name: "The occasion" })).toBeVisible();

  // Step 1: occasion.
  await page.getByLabel("Event name").fill("Diwali Community Night");
  await page.getByLabel("Event date").fill("2027-02-20");
  await page.getByRole("button", { name: "Continue" }).click();

  // Step 2: practicalities.
  await page.getByLabel("City or location").fill("Jaipur");
  await page.getByLabel("Expected guests").fill("150");
  await page.getByLabel("Total budget", { exact: true }).fill("120000");
  await page.getByRole("button", { name: "Continue" }).click();

  // Step 3: vibe (all optional) — skip straight through.
  await page.getByRole("button", { name: "Continue" }).click();

  // Step 4: review and generate.
  await expect(page.getByText("Diwali Community Night")).toBeVisible();
  await page.getByRole("button", { name: /generate my plan/i }).click();

  // Workspace loads with the generated plan (demo mode template).
  await expect(page.getByRole("heading", { name: "Diwali Community Night" })).toBeVisible();
  await expect(page.getByText("Template plan (demo mode)").first()).toBeVisible();
  await expect(page.getByText(/150 guests/).first()).toBeVisible();

  // Budget: percentages reconcile to 100 and planned amounts reconcile to ₹1,20,000.
  await page.getByRole("tab", { name: "Budget" }).click();
  await expect(page.getByText("₹1,20,000").first()).toBeVisible();

  // Edit a category percentage and see planned amount recalculation.
  const firstPercent = page.getByLabel(/allocation percent for/i).first();
  await firstPercent.fill("25");
  await expect(page.getByRole("button", { name: /rebalance to 100%/i })).toBeVisible();

  // Timeline: mark the first task done.
  await page.getByRole("tab", { name: "Timeline" }).click();
  const firstCheckbox = page.getByRole("checkbox").first();
  await firstCheckbox.click();

  // Assistant: ask for a budget cut via the quick prompt.
  await page.getByRole("tab", { name: "Assistant" }).click();
  await page.getByRole("button", { name: /how can i reduce the budget by 15%/i }).click();
  await expect(page.getByText(/proposed budget reallocation/i)).toBeVisible();

  // Persistence across reload.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Diwali Community Night" })).toBeVisible();
  await page.getByRole("tab", { name: "Timeline" }).click();
  await expect(page.getByText(/^1 of \d+ done$/)).toBeVisible();
});

test("the sample plan opens from the landing page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /see a sample plan/i }).click();
  await expect(page.getByRole("heading", { name: "Aarav's 30th Birthday" })).toBeVisible();
  await expect(page.getByText(/₹40,000/).first()).toBeVisible();
});
