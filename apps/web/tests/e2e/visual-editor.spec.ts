import { test, expect } from '@playwright/test';

test.describe('Visual Editor', () => {
  test.skip('add a sphere, see it in the viewport and code editor', async ({ page }) => {
    await page.goto('/');
    await page.click('[data-testid="mode-visual"]');
    await page.click('[data-testid="primitive-sphere"]');
    await expect(page.locator('[data-testid="code-editor"]')).toContainText('sphere');
    await expect(page.locator('canvas')).toBeVisible();
  });

  test.skip('subtract one shape from another, code shows difference()', async ({ page }) => {
    await page.goto('/');
    await page.click('[data-testid="mode-visual"]');
    await page.click('[data-testid="primitive-box"]');
    await page.click('[data-testid="primitive-sphere"]');
    await page.click('[data-testid="boolean-subtract"]');
    await expect(page.locator('[data-testid="code-editor"]')).toContainText('difference()');
  });

  test.skip('undo removes last added shape', async ({ page }) => {
    await page.goto('/');
    await page.click('[data-testid="mode-visual"]');
    await page.click('[data-testid="primitive-sphere"]');
    await page.keyboard.press('Control+z');
    await expect(page.locator('[data-testid="code-editor"]')).not.toContainText('sphere');
  });
});
