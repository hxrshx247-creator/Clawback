import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const bad = violations.filter(({ impact }) => impact === 'serious' || impact === 'critical');
  expect(bad.map(({ id, nodes }) => `${id}: ${nodes[0]?.html ?? ''}`)).toEqual([]);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

export async function openDemo(page: Page, title: string) {
  await page.goto('/check');
  await page.getByRole('button', { name: `Open: ${title}` }).click();
  await expect(page.getByRole('heading', { name: 'Check the facts' })).toBeFocused();
}

export async function confirmAll(page: Page) {
  const buttons = page.getByRole('button', { name: /^These \d+ are correct$/ });
  while ((await buttons.count()) > 0) await buttons.first().click();
}

export async function runCheck(page: Page, title: string) {
  await page.getByRole('button', { name: 'Check this decision' }).click();
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeFocused();
}
