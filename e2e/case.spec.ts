import { expect, test, type Page } from '@playwright/test';
import { confirmAll, expectAccessible, openDemo, runCheck } from './steps';

async function sendLetter(page: Page, demo: string, title: string, on: string) {
  await openDemo(page, demo);
  await confirmAll(page);
  await runCheck(page, title);
  for (let i = 0; i < 2; i += 1) {
    await page.getByRole('button', { name: 'Write the letter' }).click();
  }
  await page.getByRole('button', { name: 'I have read it and approve it' }).click();
  await page.getByLabel('Date you sent it').fill(on);
  await page.getByRole('button', { name: 'I sent it on this date' }).click();
  await expect(page.getByRole('heading', { name: 'Waiting for the insurer' })).toBeFocused();
}

test('no reply leads to a file the user approves before printing', async ({ page }) => {
  await sendLetter(page, 'A cut that goes too far', 'You can question ₹30,000', '2026-09-10');
  await expect(page.getByText('24 September 2026')).toBeVisible();
  await expect(page.getByText('10 October 2026', { exact: true })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'They have not replied' }).click();
  await page.getByRole('button', { name: 'Prepare the file for the Insurance Ombudsman' }).click();
  await expect(page.getByRole('heading', { name: 'Ready to take further' })).toBeFocused();
  await expect(page.getByRole('heading', { name: /File for the/ })).toHaveCount(0);
  await page.getByLabel('No', { exact: true }).check();
  await expect(page.getByText('The amount in dispute is ₹30,000')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Print the file' })).toHaveCount(0);
  await page.getByRole('button', { name: 'I have read this file and approve it' }).click();
  await expect(page.getByRole('button', { name: 'Print the file' })).toBeVisible();
  await expectAccessible(page);
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('heading', { name: /File for the/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Ready to take further' })).toBeHidden();
});

test('Back from a sent letter goes to the start, where the case can be opened again', async ({
  page,
}) => {
  await sendLetter(page, 'A cut that goes too far', 'You can question ₹30,000', '2026-09-10');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Waiting for the insurer' })).toBeVisible();
  await page.goBack();
  await page.getByRole('button', { name: 'Go back to it' }).click();
  await expect(page.getByRole('heading', { name: 'Waiting for the insurer' })).toBeFocused();
});

test('a reply counts only after the user confirms it', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await sendLetter(page, 'A cut that goes too far', 'You can question ₹30,000', '2026-09-10');
  await page.getByLabel('Date of the reply').fill('2026-09-18');
  await page.getByLabel('What did they say?').selectOption({ label: 'They refused' });
  await page.getByRole('button', { name: 'Enter this reply' }).click();
  await expect(page.getByRole('heading', { name: 'Waiting for the insurer' })).toBeVisible();
  await expect(page.getByText('10 October 2026', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Yes, that is what they said' }).click();
  await expect(page.getByRole('heading', { name: 'The insurer replied' })).toBeFocused();
  await expect(page.getByText('18 September 2026', { exact: true })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Check again with new facts' }).click();
  await expect(page.getByRole('heading', { name: 'Check the facts' })).toBeFocused();
});

for (const width of [360, 1200]) {
  test(`the rules page shows every version at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/rules');
    const waiting = page.locator('details', { hasText: 'a change is waiting' });
    await expect(waiting).toHaveCount(1);
    await waiting.locator('summary').click();
    await expect(waiting.locator('.passport')).toHaveCount(2);
    await expect(waiting).toContainText('Waiting for a person to approve it');
    await expectAccessible(page);
  });
}
