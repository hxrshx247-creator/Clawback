import { expect, test } from '@playwright/test';
import { confirmAll, expectAccessible, openDemo, runCheck } from './steps';

for (const width of [360, 1200]) {
  test(`the landing page is accessible at ${width} px and leads to the check`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await expectAccessible(page);
    await page.getByRole('link', { name: 'Start a claim review' }).click();
    await expect(page.getByRole('heading', { level: 1, name: /cut right/ })).toBeVisible();
  });
}

for (const [country, demo, title] of [
  ['India', 'A cut that goes too far', 'You can question ₹30,000'],
  ['Meridia (made up)', 'The same claim in another country', 'You can question Mc 75,000'],
] as const) {
  test(`the sample claim shows what the real check finds in ${country}`, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: country }).click();
    const shown = await page.locator('.scale-key dd').allTextContents();
    await openDemo(page, demo);
    await confirmAll(page);
    await runCheck(page, title);
    await expect(page.locator('.paid-amount')).toHaveText(shown[0] ?? '');
    await expect(page.locator('.totals dd').nth(0)).toHaveText(shown[1] ?? '');
    await expect(page.locator('.totals dd').nth(1)).toHaveText(shown[2] ?? '');
  });
}
