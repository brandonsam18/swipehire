// The automatic app checks: `npm run check:app` uses SwipeHire like a person would,
// in the engines behind Safari (at iPhone size) and Chrome (at laptop size).
import { defineConfig, devices } from "@playwright/test";

const ADDRESS = "http://127.0.0.1:8124";

export default defineConfig({
  testDir: "app-checks",
  testMatch: "*.check.js",
  outputDir: "app-checks/results",
  fullyParallel: true,
  // A test.only left in by accident would quietly skip every other check.
  forbidOnly: true,
  // The offline copy (sw.js) is only turned on in the check for it, so every other check sees the files as they are now.
  use: { baseURL: ADDRESS, screenshot: "only-on-failure", serviceWorkers: "block" },
  projects: [
    { name: "phone", use: { ...devices["iPhone SE (3rd gen)"] } },
    { name: "laptop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
  ],
  webServer: { command: "python3 serve.py", url: ADDRESS, reuseExistingServer: true },
});
