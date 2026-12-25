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

test('the sample claim shows what the real check finds', async ({ page }) => {
  await page.goto('/');
  const shown = await page.locator('.sample dl dd').allTextContents();
  const cuts = await page.locator('.cuts .amount').allTextContents();
  await openDemo(page, 'A cut that goes too far');
  await confirmAll(page);
  await runCheck(page, 'You can question ₹30,000');
  await expect(page.locator('.split-head p')).toContainText(`Cut ${shown[0] ?? ''}.`);
  await expect(page.locator('.totals dd')).toHaveText([...shown.slice(1), '₹0']);
  await expect(page.locator('.result summary .amount')).toHaveText(cuts);
});
