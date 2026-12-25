import { expect, test, type Page } from '@playwright/test';
import { confirmAll, expectAccessible, openDemo, runCheck } from './steps';

const password = 'made-up-password';
let count = 0;
const newEmail = () => `user-${Date.now()}-${test.info().workerIndex}-${++count}@example.com`;

async function signUp(page: Page, email: string) {
  await page.getByRole('button', { name: 'Create an account instead' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel(/Choose a password/).fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByLabel('Email')).toHaveCount(0);
}

async function save(page: Page, title: string) {
  await page.getByLabel('A name for this case').fill(title);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText(`Saved as “${title}”`)).toBeVisible();
}

async function toLetter(page: Page) {
  await openDemo(page, 'A cut that goes too far');
  await confirmAll(page);
  await runCheck(page, 'You can question ₹30,000');
  await page.getByRole('button', { name: 'Write the letter' }).click();
  await page.getByLabel('Your name').fill('Test User');
  await page.getByRole('button', { name: 'Write the letter' }).click();
  await expect(page.locator('.letter-sheet textarea')).toHaveValue(/Test User/);
}

test('work done signed out is saved after signing up, and the case goes on from there', async ({
  page,
}) => {
  await toLetter(page);
  await page.getByRole('button', { name: 'Approve' }).click();
  await page.getByRole('button', { name: 'Save this case' }).click();
  const email = newEmail();
  await signUp(page, email);
  await save(page, 'First claim');
  await expect(page.locator('.letter-sheet textarea')).toHaveValue(/Test User/);

  // An edit takes the approval back, and is kept when it is saved.
  await page.locator('.letter-sheet textarea').fill('My own words about ₹30,000 more');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Saved as “First claim”')).toBeVisible();
  await page.getByRole('button', { name: 'Approve' }).click();
  await page.getByLabel(/date/i).first().fill('2026-09-10');
  await page.getByRole('button', { name: /sent/i }).first().click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Waiting for the insurer');

  await page.getByRole('button', { name: '← Start a new claim' }).click();
  await expect(page.getByText('Waiting for the insurer. Reply due by')).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Open: First claim' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Waiting for the insurer');
});

test('an old copy cannot replace a newer one', async ({ page, context }) => {
  await page.goto('/check');
  await signUp(page, newEmail());
  await expect(page.getByText('Nothing saved yet')).toBeVisible();
  await openDemo(page, 'A fair cut');
  await page.getByRole('button', { name: 'Save this case' }).click();
  await save(page, 'Shared claim');
  const other = await context.newPage();
  await other.goto('/check');
  await other.getByRole('button', { name: 'Open: Shared claim' }).click();
  await expect(other.getByRole('heading', { name: 'Check the facts' })).toBeFocused();
  await confirmAll(other);
  await other.getByRole('button', { name: 'Save changes' }).click();
  await expect(other.getByText('Saved as “Shared claim”')).toBeVisible();
  await confirmAll(page);
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('changed in another tab')).toBeVisible();
});

test('being signed out while working loses nothing', async ({ page, context }) => {
  await page.goto('/check');
  const email = newEmail();
  await signUp(page, email);
  await openDemo(page, 'A fair cut');
  await page.getByRole('button', { name: 'Save this case' }).click();
  await save(page, 'Long claim');
  await confirmAll(page);
  await context.clearCookies();
  await page.getByRole('button', { name: 'Check this decision' }).click();
  await expect(page.getByText('Everything on this page is still here')).toBeVisible();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByLabel('Email')).toHaveCount(0);
  await runCheck(page, 'There is nothing to dispute');
});

test('one user cannot reach another’s case, and a deleted account is gone', async ({
  page,
  browser,
}) => {
  const email = newEmail();
  await page.goto('/check');
  await signUp(page, email);
  await openDemo(page, 'A fair cut');
  await page.getByRole('button', { name: 'Save this case' }).click();
  await save(page, 'Private claim');
  const [mine] = (await (await page.request.get('/api/cases')).json()) as { id: string }[];

  const stranger = await (await browser.newContext()).newPage();
  await stranger.goto('/check');
  await signUp(stranger, newEmail());
  await expect(stranger.getByText('Nothing saved yet')).toBeVisible();
  expect((await stranger.request.get(`/api/cases/${mine?.id}`)).status()).toBe(404);

  // Page scripts cannot read the sign-in.
  expect(await page.evaluate(() => document.cookie)).toBe('');

  await page.goBack();
  await expect(page.getByRole('heading', { name: 'You left a claim open' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await page.getByRole('button', { name: 'Delete for good' }).click();
  await expect(page.getByRole('heading', { name: 'You left a claim open' })).toHaveCount(0);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('That email and password do not match')).toBeVisible();
});
