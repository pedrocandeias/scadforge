import { test, expect } from '@playwright/test';
import { writeCode, expectRendered } from './helpers';

test('code renders and recovers after an OpenSCAD syntax error', async ({ page }) => {
  await page.goto('/');
  await writeCode(page, 'cube(20);');
  await expectRendered(page);
  await writeCode(page, 'cube(((broken');
  await expect(page.getByTestId('three-viewport').getByRole('alert')).toBeVisible({
    timeout: 45_000,
  });
  await writeCode(page, 'sphere(8);');
  await expectRendered(page);
});
