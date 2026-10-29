import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run against the dev server in demo mode (no GEMINI_API_KEY
 * required): the /api/plan route returns a clearly-labeled template plan.
 *
 * Uses the system-installed Chrome via `channel: "chrome"` so no browser
 * download is needed. On machines without Chrome, install the bundled
 * Chromium with `npx playwright install chromium` and remove the channel
 * option.
 */
export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  fullyParallel: false,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:3100",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "chrome", use: { ...devices["Desktop Chrome"], channel: "chrome" } },
  ],
  webServer: {
    // Tests exercise the production build (truest CSP + behavior).
    command: "npm run build && npm run start -- --port 3100",
    url: "http://127.0.0.1:3100",
    reuseExistingServer: true,
    timeout: 240_000,
  },
});
