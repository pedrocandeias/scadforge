import { test, expect } from '@playwright/test';
import { expectRendered } from './helpers';

test('adding a graph node generates source and renders geometry', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('mode-graph').click();
  await page.getByTestId('node-canvas').click();
  await page.keyboard.press('Space');
  const search = page.getByPlaceholder('Search nodes…');
  await search.fill('sphere');
  await search.press('Enter');
  await expect(page.getByTestId('node-canvas')).toContainText('Sphere');
  await page.getByTestId('mode-code').click();
  await expect(page.getByTestId('code-editor')).toContainText('sphere(');
  await expectRendered(page);
});
