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

test('the headline is in the page once, and the first screen says what this is for', async ({
  page,
}) => {
  await page.goto('/');
  const cover = page.locator('.cover');
  const words = 'Your insurer made the cut. We check the math.';
  await expect(cover.getByRole('heading', { level: 1 })).toHaveText(words);
  await expect(cover.getByRole('heading', { level: 1, name: words, exact: true })).toBeVisible();
  await expect(cover).toContainText('Upload three PDFs, see which cuts to question.');
  await expect(cover).toContainText('Fictional claims only.');
});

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

test('the bar under the figure is drawn to scale', async ({ page }) => {
  await page.goto('/');
  const shares = await page.locator('.cut-bar button').evaluateAll((buttons) => {
    const widths = buttons.map((button) => button.getBoundingClientRect().width);
    const all = widths.reduce((sum, width) => sum + width, 0);
    return widths.map((width) => Math.round((width / all) * 87));
  });
  expect(shares).toEqual([12, 45, 30]);
});

test('the rule timeline can be used with the keyboard', async ({ page }) => {
  await page.goto('/');
  const record = page.getByRole('tabpanel');
  // It opens on a rule that is in force and approved.
  await expect(record).toContainText('✓ In force');
  await expect(record.locator('dl > div').last()).toHaveText(/^Approved by.+, \d+ \w+ \d{4}$/);
  // A key pressed before the page's code has loaded does nothing, so it is pressed until it does.
  await expect(async () => {
    await page.getByRole('tab', { selected: true }).press('End');
    await expect(record).toContainText('answering a complaint', { timeout: 500 });
  }).toPass();
  await page.keyboard.press('Home');
  await expect(page.getByRole('tab', { name: 'Escalation route' })).toBeFocused();
  await expect(record).toContainText('✓ In force');
  await page.getByRole('tab', { name: 'Ratio limits' }).click();
  await expect(record).toContainText('✗ Superseded');
  await expect(record).toContainText('Not approved, so it is never used');
  await expectAccessible(page);
});

for (const [width, height] of [
  [390, 800],
  [1440, 1400],
] as const) {
  test(`scrolling to the end leaves the last call in full view at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.evaluate(() => {
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
    });
    const call = page.locator('.closing').getByRole('link', { name: 'Check your claim' });
    await expect(call).toHaveCSS('opacity', '1');
    await expect(call).toBeInViewport({ ratio: 1 });
  });
}

test('a part arrives once, and is whole wherever the reader stops', async ({ page }) => {
  await page.goto('/');
  const heading = page.getByRole('heading', { name: 'Rule Passport' });
  await expect(heading).toHaveAttribute('data-reveal', 'waiting');
  await heading.evaluate((node) => {
    window.scrollTo({ top: node.getBoundingClientRect().top - 500, behavior: 'instant' });
  });
  await expect(heading).toHaveAttribute('data-reveal', 'done');
  await expect(heading).toHaveCSS('opacity', '1');

  // What was passed on the way has arrived too, so scrolling back plays nothing.
  await page.evaluate(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  await expect(heading).toHaveAttribute('data-reveal', 'done');
  await expect(page.locator('.problem h2')).not.toHaveAttribute('data-reveal', 'waiting');
});

test('with reduced motion nothing waits for the scroll', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  // Only the ground of the bar changes, and that is a colour.
  const moving = await page.evaluate(() =>
    document.getAnimations().map((animation) => (animation as CSSAnimation).animationName),
  );
  expect(moving.filter((name) => name !== 'show')).toEqual([]);
  await expect(page.locator('[data-reveal]')).toHaveCount(0);
});

test('the bar marks the section being read, and its menu closes on a choice', async ({ page }) => {
  await page.goto('/');
  const main = page.getByRole('navigation', { name: 'Main' });
  await main.getByRole('link', { name: 'How it works' }).click();
  await expect(main.locator('[aria-current]')).toHaveText('How it works');

  await page.setViewportSize({ width: 390, height: 800 });
  await page.getByText('Menu', { exact: true }).click();
  const menu = page.getByRole('navigation', { name: 'Menu' });
  await menu.getByRole('link', { name: 'Rule Passport' }).click();
  await expect(menu).toBeHidden();
  await expect(page.locator('#passport')).toBeInViewport();
});
