import { expect, test } from '@playwright/test';

for (const path of ['/', '/check', '/rules', '/no-such-page']) {
  test(`${path} runs its own scripts and no others`, async ({ page }) => {
    const refused: string[] = [];
    page.on('console', (message) => {
      if (/content security policy/i.test(message.text())) refused.push(message.text());
    });
    const first = await page.goto(path);
    const policy = first?.headers()['content-security-policy'] ?? '';
    expect(policy).toMatch(/script-src 'self' 'nonce-[\w+/=]+' 'strict-dynamic';/);
    expect(policy).not.toContain('unsafe');
    expect(first?.headers()['x-frame-options']).toBe('DENY');
    await page.waitForLoadState('networkidle');
    expect(refused).toEqual([]);

    await page.evaluate(() => {
      document.body.insertAdjacentHTML('beforeend', '<img src="x" onerror="window.name=\'ran\'">');
    });
    await expect.poll(() => refused.length).toBeGreaterThan(0);
    expect(await page.evaluate(() => window.name)).toBe('');

    const second = await page.goto(path);
    expect(second?.headers()['content-security-policy']).not.toBe(policy);
  });
}

test('answers from the server routes cannot be framed, sniffed or read by other sites', async ({
  request,
}) => {
  const headers = (await request.get('/api/demos/d1')).headers();
  expect(headers).toMatchObject({
    'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
    'x-content-type-options': 'nosniff',
    'cross-origin-resource-policy': 'same-origin',
    'cache-control': 'no-store',
  });
  expect(headers).not.toHaveProperty('access-control-allow-origin');
});
