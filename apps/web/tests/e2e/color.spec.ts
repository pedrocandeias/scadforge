import { test, expect } from '@playwright/test';

/** Trigger a React-controlled color input change. */
async function setColor(page: import('@playwright/test').Page, testId: string, hex: string) {
  await page.locator(`[data-testid="${testId}"]`).evaluate((el, color) => {
    const input = el as HTMLInputElement;
    const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    nativeSetter?.call(input, color);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, hex);
}

test.describe('Visual editor color', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.click('[data-testid="mode-visual"]');
    await page.click('[data-testid="add-box"]');
    // Select the newly added object
    await page.locator('[data-testid^="scene-item-"]').first().click();
  });

  test('changing color emits color() in generated code', async ({ page }) => {
    await setColor(page, 'color-picker', '#ff0000');

    await page.click('[data-testid="mode-code"]');

    const codeEditor = page.locator('[data-testid="code-editor"]');
    await expect(codeEditor).toContainText('color(', { timeout: 5000 });
  });

  test('generated color() values are in 0-1 range', async ({ page }) => {
    await setColor(page, 'color-picker', '#ff8000');

    await page.click('[data-testid="mode-code"]');

    const codeEditor = page.locator('[data-testid="code-editor"]');
    // #ff8000 → r=1.000, g≈0.502
    await expect(codeEditor).toContainText('1.000', { timeout: 5000 });
    await expect(codeEditor).toContainText('0.502', { timeout: 2000 });
  });

  test('viewport color swatch and round-trip reflect the selected color', async ({ page }) => {
    // Set a very distinct red color
    await setColor(page, 'color-picker', '#ff0000');

    // The color swatch in the toolbar should update immediately.
    const swatch = page.locator('[data-testid="color-picker"] + span, label:has([data-testid="color-picker"]) span');
    const bg = await swatch.evaluate((el: HTMLElement) => el.style.background);
    // RGB form: "rgb(255, 0, 0)" or hex "#ff0000"
    expect(bg.toLowerCase()).toMatch(/rgb\(255,\s*0,\s*0\)|#ff0000/);

    // Switch to code, verify color() emitted, then back to visual.
    await page.click('[data-testid="mode-code"]');
    await expect(page.locator('[data-testid="code-editor"]')).toContainText('color(', { timeout: 5000 });

    await page.click('[data-testid="mode-visual"]');
    await page.waitForTimeout(300);

    // After round-trip the scene should still show a box, NOT a code-block.
    // If code-to-visual failed to parse color(), it would fall back to a code-block.
    await expect(page.locator('[data-testid^="scene-item-"]').first()).not.toContainText('code-block');
  });

  test('changing color shows no error bar', async ({ page }) => {
    // Capture console messages for diagnosis
    const logs: string[] = [];
    page.on('console', msg => logs.push(`[${msg.type()}] ${msg.text()}`));

    // Capture any error bar text for diagnosis
    await setColor(page, 'color-picker', '#00ff00');

    // Wait long enough for the render pipeline to settle (WASM can be slow)
    await page.waitForTimeout(4000);

    const errorBar = page.locator('.bg-red-900\\/80');
    const isVisible = await errorBar.isVisible();
    if (isVisible) {
      const errorText = await errorBar.textContent();
      throw new Error(`Error bar: "${errorText}"\nAll console logs:\n${logs.join('\n')}`);
    }

    await expect(errorBar).not.toBeVisible();
  });
});
