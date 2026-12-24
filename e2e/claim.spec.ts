import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const bad = violations.filter(({ impact }) => impact === 'serious' || impact === 'critical');
  expect(bad.map(({ id, nodes }) => `${id}: ${nodes[0]?.html ?? ''}`)).toEqual([]);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

async function openDemo(page: Page, title: string) {
  await page.goto('/');
  await page.getByRole('button', { name: `Open: ${title}` }).click();
  await expect(page.getByRole('heading', { name: 'Check the facts' })).toBeFocused();
}

async function confirmAll(page: Page) {
  const buttons = page.getByRole('button', { name: /^These \d+ are correct$/ });
  while ((await buttons.count()) > 0) await buttons.first().click();
}

async function runCheck(page: Page, title: string) {
  await page.getByRole('button', { name: 'Check this decision' }).click();
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeFocused();
}

const settled = [
  ['A cut that goes too far', 'You can question ₹30,000', ['₹57,000', '₹30,000', '₹0'], true],
  ['A fair cut', 'There is nothing to dispute', ['₹57,000', '₹0', '₹0'], false],
  [
    'The same claim in another country',
    'You can question Mc 75,000',
    ['Mc 12,000', 'Mc 75,000', 'Mc 0'],
    true,
  ],
] as const;

for (const [demo, title, amounts, hasLetter] of settled) {
  test(`${demo}: confirm, check and see the split`, async ({ page }) => {
    await openDemo(page, demo);
    await expect(page.getByRole('button', { name: 'Check this decision' })).toBeDisabled();
    await confirmAll(page);
    await runCheck(page, title);
    await expect(page.locator('.totals dd')).toHaveText([...amounts]);
    await expect(page.getByRole('button', { name: 'Write the letter' })).toHaveCount(
      hasLetter ? 1 : 0,
    );
  });
}

for (const demo of ['A bill with no breakdown', 'A policy that does not say']) {
  test(`${demo}: names what to provide next and offers no letter`, async ({ page }) => {
    await openDemo(page, demo);
    await confirmAll(page);
    await runCheck(page, 'still needs proof');
    await page.locator('details', { hasText: 'Needs proof' }).first().locator('summary').click();
    await expect(page.locator('details[open] .next').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Write the letter' })).toHaveCount(0);
  });
}

test('A full rejection: asks the open question, then shows findings and no amount', async ({
  page,
}) => {
  await openDemo(page, 'A full rejection');
  await page.getByRole('link', { name: /Is this letter all you received/ }).click();
  await confirmAll(page);
  const item = page.locator('.fact-missing');
  await item.getByRole('combobox').selectOption({ label: 'Yes' });
  await item.getByRole('button', { name: 'Save' }).click();
  await confirmAll(page);
  await runCheck(page, 'You can question this decision');
  await expect(page.getByText('no amount was calculated')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Points about the whole claim' })).toBeVisible();
  await expect(page.locator('.totals')).toHaveCount(0);
  await expectAccessible(page);
});

test('every cut opens to a quote with its page, a passport and steps', async ({ page }) => {
  await openDemo(page, 'A cut that goes too far');
  await confirmAll(page);
  await runCheck(page, 'You can question ₹30,000');
  const cuts = page.locator('details.result');
  await expect(cuts).toHaveCount(3);
  for (const cut of await cuts.all()) {
    await cut.locator('summary').click();
    await expect(cut.locator('.source q').first()).toBeVisible();
    await expect(cut.locator('.source').first()).toContainText(/page \d/);
    await expect(cut.locator('.passport').first()).toContainText('IN-ROOM-RATIO-01');
    expect(await cut.locator('.steps li').count()).toBeGreaterThan(1);
  }
  await expectAccessible(page);
});

test('the letter warns about a changed amount and needs approval again', async ({ page }) => {
  await openDemo(page, 'A cut that goes too far');
  await confirmAll(page);
  await runCheck(page, 'You can question ₹30,000');
  await page.getByRole('button', { name: 'Write the letter' }).click();
  await page.getByLabel('Your name').fill('Meera Nair');
  await page.getByRole('button', { name: 'Write the letter' }).click();
  const letter = page.getByLabel('Letter', { exact: true });
  await expect(letter).toHaveValue(/Meera Nair/);
  await expect(page.getByRole('button', { name: 'Copy' })).toHaveCount(0);
  const text = await letter.inputValue();
  await letter.fill(text.replace('₹30,000', '₹35,000'));
  await expect(page.getByText('An amount no longer matches the check.')).toBeVisible();
  await page.getByRole('button', { name: 'Undo my edits' }).click();
  await expect(page.getByText('An amount no longer matches the check.')).toHaveCount(0);
  await page.getByRole('button', { name: 'I have read it and approve it' }).click();
  await expect(page.getByRole('button', { name: 'Copy' })).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.letter-print')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your letter' })).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await letter.press('End');
  await letter.pressSequentially(' ');
  await expect(page.getByRole('button', { name: 'Copy' })).toHaveCount(0);
  await expectAccessible(page);
});

test('a one-rupee mismatch stops the check', async ({ page }) => {
  await openDemo(page, 'A cut that goes too far');
  await confirmAll(page);
  const total = page.locator('#fact-bill-totalMinor');
  await total.getByRole('button', { name: 'Change' }).click();
  await total.getByRole('textbox').fill('2,32,001');
  await total.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('.mismatch').first()).toContainText('Difference: ₹1.');
  await expect(page.getByRole('button', { name: 'Check this decision' })).toBeDisabled();
});

test('the first demo works from start to letter with the keyboard only', async ({ page }) => {
  await page.goto('/');
  const press = async (name: string | RegExp) => {
    const target = page.getByRole('button', { name }).first();
    for (let i = 0; i < 120; i += 1) {
      if (await target.evaluate((node) => node === document.activeElement)) break;
      await page.keyboard.press('Tab');
    }
    await expect(target).toBeFocused();
    await page.keyboard.press('Enter');
  };
  await press('Open: A cut that goes too far');
  await expect(page.getByRole('heading', { name: 'Check the facts' })).toBeFocused();
  for (let i = 0; i < 3; i += 1) await press(/^These \d+ are correct$/);
  await press('Check this decision');
  await expect(page.getByRole('heading', { name: 'You can question ₹30,000' })).toBeFocused();
  await press('Write the letter');
  await expect(page.getByRole('heading', { name: 'Your letter' })).toBeFocused();
  await press('Write the letter');
  await press('I have read it and approve it');
  await expect(page.getByRole('button', { name: 'Copy' })).toBeVisible();
});

for (const width of [360, 1200]) {
  test(`start and fact screens are accessible at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Open: A full rejection' }).click();
    await expect(page.getByRole('heading', { name: 'Check the facts' })).toBeFocused();
    await expectAccessible(page);
  });
}
