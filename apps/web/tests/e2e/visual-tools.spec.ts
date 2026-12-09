import { test, expect, type Page } from '@playwright/test';
import { expectRendered } from './helpers';

const items = (page: Page) => page.locator('[data-testid^="scene-item-"]');
const position = (page: Page, axis: string) =>
  page
    .getByRole('region', { name: 'Position', exact: true })
    .getByRole('spinbutton', { name: axis, exact: true });

async function changeColor(page: Page, color: string) {
  await page.getByTestId('color-picker').evaluate((element, value) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(element, value);
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  }, color);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('mode-visual').click();
  await expect(page.getByTestId('three-viewport').locator('canvas')).toBeVisible();
});

test('duplicate and mirror copies retain colors and undo/redo targets', async ({ page }) => {
  await page.getByTestId('add-box').click();
  await items(page).first().click();
  await position(page, 'X').fill('30');
  await position(page, 'X').press('Tab');
  await page.getByRole('button', { name: 'Duplicate', exact: true }).click();
  await expect(items(page)).toHaveCount(2);
  const duplicateId = await items(page).nth(1).getAttribute('data-testid');
  await changeColor(page, '#ff8000');
  await page.getByTestId('toolbar-undo').click();
  await page.getByTestId('toolbar-undo').click();
  await expect(items(page)).toHaveCount(1);
  await page.getByTestId('toolbar-redo').click();
  await page.getByTestId('toolbar-redo').click();
  await expect(items(page).nth(1)).toHaveAttribute('data-testid', duplicateId!);
  await expect(page.getByTestId('color-picker')).toHaveValue('#ff8000');
  await expect(position(page, 'X')).toHaveValue('40');
  await page.getByRole('button', { name: 'Mirror X', exact: true }).click();
  await expect(items(page)).toHaveCount(3);
  await expect(position(page, 'X')).toHaveValue('-40');
  await expect(page.getByTestId('color-picker')).toHaveValue('#ff8000');
  await items(page).first().click();
  await expect(page.getByTestId('color-picker')).toHaveValue('#4a90d9');
  await expect(position(page, 'X')).toHaveValue('30');
  await expectRendered(page);
});

test('aligns edges of different widths and undoes the alignment', async ({ page }) => {
  await page.getByTestId('add-box').click();
  await page.getByTestId('add-box').click();
  await items(page).nth(1).click();
  const width = page
    .getByRole('region', { name: 'Box', exact: true })
    .getByRole('spinbutton', { name: 'W', exact: true });
  await width.fill('40');
  await width.press('Tab');
  await position(page, 'X').fill('30');
  await position(page, 'X').press('Tab');
  await items(page)
    .first()
    .click({ modifiers: ['Shift'] });
  await page.getByRole('button', { name: 'Align left (X)', exact: true }).click();
  await items(page).nth(1).click();
  await expect(position(page, 'X')).toHaveValue('10');
  await page.getByTestId('toolbar-undo').click();
  await expect(position(page, 'X')).toHaveValue('30');
  await expectRendered(page);
});

test('sidebar drag shows a ghost, places on the workplane, and supports undo', async ({ page }) => {
  const canvas = page.getByTestId('three-viewport').locator('canvas');
  const rect = await canvas.boundingBox();
  if (!rect) throw new Error('Canvas bounds unavailable');
  const data = await page.evaluateHandle(() => new DataTransfer());
  await page.getByTestId('add-box').dispatchEvent('dragstart', { dataTransfer: data });
  const location = {
    dataTransfer: data,
    clientX: rect.x + rect.width * 0.6,
    clientY: rect.y + rect.height * 0.6,
  };
  await canvas.dispatchEvent('dragover', location);
  await expect(page.getByTestId('drop-preview')).toContainText('Place box:');
  await expect(items(page)).toHaveCount(0);
  await canvas.dispatchEvent('drop', location);
  await expect(page.getByTestId('drop-preview')).toHaveCount(0);
  await expect(items(page)).toHaveCount(1);
  await expect(position(page, 'Z')).toHaveValue('10');
  expect(Number(await position(page, 'X').inputValue()) % 1).toBe(0);
  await page.getByTestId('toolbar-undo').click();
  await expect(items(page)).toHaveCount(0);
  await page.getByTestId('toolbar-redo').click();
  await expect(items(page)).toHaveCount(1);
  await expectRendered(page);
});

test('ruler ignores controls and orbit drags, measures two points, and preserves selection', async ({
  page,
}) => {
  await page.getByTestId('add-box').click();
  await items(page).first().click();
  await expectRendered(page);
  const canvas = page.getByTestId('three-viewport').locator('canvas');
  const rect = await canvas.boundingBox();
  if (!rect) throw new Error('Canvas bounds unavailable');
  await page.getByRole('button', { name: 'Ruler', exact: true }).click();
  const status = page.getByTestId('ruler-status');
  await expect(status).toHaveText('Click point A');
  await page.getByRole('button', { name: 'Wireframe', exact: true }).click();
  await expect(status).toHaveText('Click point A');
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width / 2 + 40, rect.y + rect.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(status).toHaveText('Click point A');
  await canvas.click({ position: { x: rect.width / 2, y: rect.height / 2 } });
  await expect(status).toContainText('A set — click point B');
  await canvas.click({ position: { x: rect.width / 2 + 70, y: rect.height / 2 + 40 } });
  await expect(status).toContainText('Distance:');
  const distance = (await status.textContent())?.match(/Distance: ([\d.]+)/)?.[1];
  expect(Number(distance)).toBeGreaterThan(0);
  await expect(page.getByRole('region', { name: 'Position', exact: true })).toBeVisible();
  await status.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(status).toHaveText('Click point A');
  await page.getByRole('button', { name: 'Ruler', exact: true }).click();
  await expect(status).toHaveCount(0);
});
