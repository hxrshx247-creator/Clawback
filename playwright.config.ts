import { defineConfig } from '@playwright/test';

/** Uses the Chrome already on the computer, and starts the built app. */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: 'http://localhost:3100', channel: 'chrome' },
  webServer: { command: 'npx next start -p 3100', url: 'http://localhost:3100' },
});
