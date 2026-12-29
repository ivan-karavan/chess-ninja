import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests/mobile',
  workers: 2,
  retries: 0,
  timeout: 35_000,
  expect: { timeout: 4500 },
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4193',
    actionTimeout: 7500,
    locale: 'ru-RU',
    screenshot: 'only-on-failure',
    reducedMotion: 'reduce',
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4193 --strictPort',
    url: 'http://127.0.0.1:4193',
    reuseExistingServer: false,
  },
  projects: [
    { name: 'android', use: { ...devices['Pixel 7'], browserName: 'chromium' } },
    { name: 'iphone', testIgnore: '**/touch.spec.ts', use: { ...devices['iPhone 13'], browserName: 'webkit' } },
  ],
})
