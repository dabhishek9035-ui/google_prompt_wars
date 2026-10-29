import path from "node:path";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    // jsdom covers both pure logic tests and component tests; it is fast
    // enough at this scale and keeps the config simple.
    environment: "jsdom",
    // Route-handler tests import the Next.js server stack on first load,
    // which can be slow on cold caches — allow headroom.
    testTimeout: 20_000,
    setupFiles: ["./vitest.setup.ts"],
    include: ["tests/**/*.test.{ts,tsx}"],
    exclude: ["node_modules/**", "tests/e2e/**", ".next/**"],
    restoreMocks: true,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname),
    },
  },
});
