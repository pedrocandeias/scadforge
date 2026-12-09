import { expect, type Page } from '@playwright/test';

export async function writeCode(page: Page, source: string): Promise<void> {
  await page.getByTestId('mode-code').click();
  const editor = page.getByRole('textbox', { name: 'OpenSCAD source' });
  await editor.focus();
  await editor.press('ControlOrMeta+a');
  await page.keyboard.insertText(source);
  await expect(page.getByTestId('code-editor')).toContainText(source.split('\n')[0] ?? source);
  await expect(page.getByTestId('three-viewport')).toHaveAttribute('aria-busy', 'true');
}

export async function expectRendered(page: Page): Promise<void> {
  const viewport = page.getByTestId('three-viewport');
  await expect(viewport).toHaveAttribute('aria-busy', 'false', { timeout: 45_000 });
  await expect(viewport.getByRole('alert')).toHaveCount(0);
  await expect(viewport.locator('canvas')).toBeVisible();
}
