import { expect, test } from '@playwright/test';
import { confirmAll, expectAccessible, openDemo, runCheck } from './steps';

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
  await expect(page.locator('details.result[open]')).toHaveCount(1);
  await expect(page.locator('details.result[open] summary')).toContainText('Questionable');
  for (const cut of await cuts.all()) {
    // The questionable cut is open already.
    if (!(await cut.evaluate((node) => (node as HTMLDetailsElement).open))) {
      await cut.locator('summary').click();
    }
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

test('a click made before the page has loaded its code is not lost', async ({ page }) => {
  await page.route('**/_next/static/**/*.js', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });
  await page.goto('/check', { waitUntil: 'commit' });
  await expect(page.getByRole('button', { name: 'Open: A fair cut' })).toBeDisabled();
  await page.getByRole('button', { name: 'Open: A fair cut' }).click();
  await expect(page.getByRole('heading', { name: 'Check the facts' })).toBeFocused();
});

test('a request that gets no answer is sent once more, over another connection', async ({
  page,
}) => {
  const cookies: (string | undefined)[] = [];
  await page.route('**/api/demos/d2', async (route) => {
    cookies.push((await route.request().allHeaders()).cookie);
    if (cookies.length > 1) await route.continue();
  });
  await page.goto('/check');
  await page.evaluate(() => {
    document.cookie = 'any=1';
  });
  await page.getByRole('button', { name: 'Open: A fair cut' }).click();
  await expect(page.getByRole('heading', { name: 'Check the facts' })).toBeFocused({
    timeout: 10_000,
  });
  // The browser keeps requests without cookies apart, so the second is not stuck behind the first.
  expect(cookies).toEqual(['any=1', undefined]);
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
  await page.goto('/check');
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
    await page.goto('/check');
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Open: A full rejection' }).click();
    await expect(page.getByRole('heading', { name: 'Check the facts' })).toBeFocused();
    await expectAccessible(page);
  });
}

test('Back, Forward and a reload keep the open claim', async ({ page }) => {
  const facts = page.getByRole('heading', { name: 'Check the facts' });
  const result = page.getByRole('heading', { name: 'You can question ₹30,000' });
  await openDemo(page, 'A cut that goes too far');
  // A jump within the page is a step in the history too, and must not close the claim.
  await page.getByRole('link', { name: 'Next: What the policy says' }).click();
  await expect(facts).toBeVisible();
  await page.goBack();
  await expect(facts).toBeVisible();
  await confirmAll(page);
  await page.reload();
  await expect(page.getByText('31 of 31 answered')).toBeVisible();
  await runCheck(page, 'You can question ₹30,000');
  await page.getByRole('button', { name: 'Write the letter' }).click();
  await expect(page.getByRole('heading', { name: 'Your letter' })).toBeFocused();
  await page.goBack();
  await expect(result).toBeFocused();
  await page.goBack();
  await expect(facts).toBeFocused();
  await expect(page.getByText('31 of 31 answered')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'You left a claim open' })).toBeVisible();
  await expectAccessible(page);
  await page.goForward();
  await expect(facts).toBeFocused();
  await page.goForward();
  await expect(result).toBeFocused();
  await page.getByRole('link', { name: 'Rules', exact: true }).click();
  await page.goBack();
  await expect(result).toBeVisible();
  await page.getByRole('button', { name: '← Back to the facts' }).click();
  await page.getByRole('button', { name: '← Start again' }).click();
  await expect(page.getByRole('heading', { name: 'Try a made-up claim' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'You left a claim open' })).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
});

test('a changed fact takes the old result away', async ({ page }) => {
  await openDemo(page, 'A cut that goes too far');
  await confirmAll(page);
  await runCheck(page, 'You can question ₹30,000');
  await page.goBack();
  const start = page.locator('#fact-policy-periodStart');
  await start.getByRole('button', { name: 'Change' }).click();
  await start.getByRole('button', { name: 'I don’t know' }).click();
  await expect(start).toBeFocused();
  await expect(start).toContainText("You don't know");
  await page.goForward();
  await expect(page.getByRole('heading', { name: 'Check the facts' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Check this decision' })).toBeEnabled();
});

test('the same claim can be compared under another country’s rules', async ({ page }) => {
  await openDemo(page, 'A cut that goes too far');
  await confirmAll(page);
  await runCheck(page, 'You can question ₹30,000');
  await page.getByRole('button', { name: /^Check it with the rules of Meridia/ }).click();
  const rows = page.locator('.compare li');
  await expect(rows.first()).toContainText('Questionable ₹30,000');
  await expect(rows.last()).toContainText('Questionable Mc 75,000');
  await expect(page.locator('.other-rules')).toContainText('goes from valid to questionable');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('You can question ₹30,000');
  await expectAccessible(page);
});

test('a file that was not chosen is asked for, and the account is mentioned first', async ({
  page,
}) => {
  await page.goto('/check');
  await expect(page.getByText('You need a free account to have your own PDFs read')).toBeVisible();
  await page.getByRole('checkbox', { name: /These documents are fictional/ }).check();
  await page.getByRole('button', { name: 'Read the documents' }).click();
  await expect(page.getByText('Add the policy.')).toBeVisible();
  await expect(page.getByText('is empty')).toHaveCount(0);
});

test('one click puts the three sample PDFs in, and they can be read without an account', async ({
  page,
}) => {
  await page.goto('/check');
  await page.getByRole('button', { name: 'Put in the three sample PDFs' }).click();
  await expect(page.getByRole('status')).toContainText('All three are in');
  await expectAccessible(page);
  await page.getByRole('checkbox', { name: /These documents are fictional/ }).check();
  await page.getByRole('button', { name: 'Read the documents' }).click();
  await page.getByRole('button', { name: 'Open the saved reading' }).click();
  await expect(page.getByRole('heading', { name: 'Check the facts' })).toBeFocused();
  await confirmAll(page);
  await runCheck(page, 'You can question ₹30,000');
});

test('the three sample PDFs come in one download', async ({ page }) => {
  await page.goto('/check');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download all three' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('clawback-sample-pdfs.zip');
  expect(await download.failure()).toBeNull();
});
