import { test, expect } from '@playwright/test';
import { expectRendered } from './helpers';

test('visual primitive edits support undo and redo across editor modes', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('mode-visual').click();
  await page.getByTestId('add-box').click();
  const objects = page.getByTestId(/^scene-item-/);
  await expect(objects).toHaveCount(1);
  await expectRendered(page);
  await page.getByTestId('toolbar-undo').click();
  await expect(objects).toHaveCount(0);
  await page.getByTestId('toolbar-redo').click();
  await expect(objects).toHaveCount(1);
  await page.getByTestId('mode-code').click();
  await expect(page.getByTestId('code-editor')).toContainText('cube(');
  await expectRendered(page);
});

test('a visual boolean group uses rendered geometry and remains editable', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('mode-visual').click();
  await page.getByTestId('add-box').click();
  await expectRendered(page);
  await page.getByTestId('add-sphere').click();
  await expectRendered(page);
  const objects = page.getByTestId(/^scene-item-/);
  await objects.nth(0).click();
  await objects.nth(1).click({ modifiers: ['Shift'] });
  await page.getByTitle('Subtract (first minus rest)').click();
  await expect(objects).toHaveCount(1);
  await expect(objects).toContainText('difference()');
  await expectRendered(page);
  await expect(page.getByTestId('three-viewport')).toHaveAttribute(
    'data-geometry-source',
    'rendered',
  );
  await page.getByTitle('Ungroup / split').click();
  await expect(objects).toHaveCount(2);
  await expect(page.getByTestId('three-viewport')).toHaveAttribute(
    'data-geometry-source',
    'objects',
  );
});
