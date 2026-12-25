import { defineConfig } from '@playwright/test';

/** Uses the Chrome already on the computer, and starts the built app. */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: 'http://localhost:3100', channel: 'chrome' },
  webServer: [
    { command: 'node e2e/fake-supabase.ts', url: 'http://localhost:3101/health' },
    {
      command: 'npx next start -p 3100',
      url: 'http://localhost:3100',
      // Set here, so a test never reaches the real accounts or the real AI service.
      env: {
        LIVE_READING: 'off',
        NEXT_PUBLIC_SUPABASE_URL: 'http://localhost:3101',
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'fake-publishable-key',
        SUPABASE_SECRET_KEY: 'fake-secret-key',
      },
    },
  ],
});
