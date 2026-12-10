import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://localhost:3000";

// Flujos críticos: primero en celular (390 x 844), después en computadora.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    locale: "es-MX",
    timezoneId: "America/Mexico_City",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "celular",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
        locale: "es-MX",
        timezoneId: "America/Mexico_City",
      },
    },
    {
      name: "computadora",
      use: {
        ...devices["Desktop Chrome"],
        locale: "es-MX",
        timezoneId: "America/Mexico_City",
      },
    },
  ],
  webServer: {
    command: "npm run dev",
    url: baseURL,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
