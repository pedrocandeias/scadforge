import { test, expect } from '@playwright/test';

test.describe('Code Editor', () => {
  test.skip('type cube(20); and see a cube in the viewport', async ({ page }) => {
    await page.goto('/');
    await page.click('[data-testid="mode-code"]');
    await page.locator('.monaco-editor').click();
    await page.keyboard.type('cube(20);');
    await page.waitForTimeout(600);
    await expect(page.locator('canvas')).toBeVisible();
  });

  test.skip('syntax error shows red underline', async ({ page }) => {
    await page.goto('/');
    await page.click('[data-testid="mode-code"]');
    await page.locator('.monaco-editor').click();
    await page.keyboard.type('cube(((broken');
    await page.waitForTimeout(600);
    await expect(page.locator('.monaco-editor .squiggly-error')).toBeVisible();
  });

  test.skip('autocomplete suggests sphere when typing sph', async ({ page }) => {
    await page.goto('/');
    await page.click('[data-testid="mode-code"]');
    await page.locator('.monaco-editor').click();
    await page.keyboard.type('sph');
    await expect(page.locator('.monaco-editor .suggest-widget')).toBeVisible();
  });
});
