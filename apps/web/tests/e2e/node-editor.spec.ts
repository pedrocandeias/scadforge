import { test, expect } from '@playwright/test';

test.describe('Node Editor', () => {
  test.skip('add a sphere node, connect to output, viewport renders sphere', async ({ page }) => {
    await page.goto('/');
    await page.click('[data-testid="mode-graph"]');
    await page.keyboard.press('Space');
    await page.fill('[data-testid="node-search"]', 'sphere');
    await page.press('[data-testid="node-search"]', 'Enter');
    await expect(page.locator('[data-testid="node-sphere"]')).toBeVisible();
  });

  test.skip('connect a number node to sphere radius, change value, viewport updates', async ({
    page,
  }) => {
    await page.goto('/');
    await page.click('[data-testid="mode-graph"]');
    // TODO: implement in Phase 3
    await expect(page.locator('canvas')).toBeVisible();
  });
});
