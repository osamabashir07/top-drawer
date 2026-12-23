import { defineConfig, devices } from '@playwright/test'

// These tests open the real app in a real browser and use it like a person would.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  reporter: 'list',
  use: { channel: process.env.TEST_BROWSER ?? 'chrome' },

  // Every test runs on both sizes.
  projects: [
    { name: 'laptop', use: { viewport: { width: 1366, height: 768 } } },
    { name: 'phone', use: devices['Pixel 7'] },
  ],
})
