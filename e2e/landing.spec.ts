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

test('choosing a part of the bar opens the working behind that cut', async ({ page }) => {
  await page.goto('/');
  const bar = page.getByRole('group', { name: 'Choose a cut to see its working' });
  await bar.getByRole('button', { name: 'Room' }).click();
  await expect(page.locator('.cuts details[open]')).toHaveCount(1);
  await expect(page.locator('.cuts details[open]')).toContainText('4 days at ₹5,000');
  await page.locator('.cuts summary').nth(1).click();
  await expect(bar.getByRole('button', { name: 'Surgeon' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('the rule timeline can be used with the keyboard', async ({ page }) => {
  await page.goto('/');
  const record = page.getByRole('tabpanel');
  await expect(record).toContainText('✗ Superseded');
  // A key pressed before the page's code has loaded does nothing, so it is pressed until it does.
  await expect(async () => {
    await page.getByRole('tab', { selected: true }).press('End');
    await expect(record).toContainText('answering a complaint', { timeout: 500 });
  }).toPass();
  await page.keyboard.press('Home');
  await expect(page.getByRole('tab', { name: 'Escalation route' })).toBeFocused();
  await expect(record).toContainText('✓ In force');
  await expectAccessible(page);
});
