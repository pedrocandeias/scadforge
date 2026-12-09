import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import { writeCode, expectRendered } from './helpers';

// Two overlapping 10-unit cubes offset 5 units on X have analytical volumes.
// This checks the actual WASM output and the browser download, without a mock.
for (const { operation, volume } of [
  { operation: 'union', volume: 1500 },
  { operation: 'difference', volume: 500 },
  { operation: 'intersection', volume: 500 },
]) {
  test(`${operation} renders in each editor and exports the expected solid`, async ({ page }) => {
    // Exercise the supported anchor-download path in both browsers.
    await page.addInitScript(() => {
      Object.defineProperty(window, 'showSaveFilePicker', { value: undefined, configurable: true });
    });
    await page.goto('/');
    await writeCode(page, `${operation}() { cube(10); translate([5,0,0]) cube(10); }`);
    await expectRendered(page);

    for (const mode of ['visual', 'graph', 'code']) {
      await page.getByTestId(`mode-${mode}`).click();
      await expect(page.getByTestId('three-viewport')).toHaveAttribute(
        'data-geometry-source',
        'rendered',
      );
      await expectRendered(page);
    }

    await page.getByTestId('toolbar-export').click();
    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('export-stl').click();
    const download = await downloadPromise;
    const path = await download.path();
    if (!path) throw new Error('STL download was not saved');
    const data = await readFile(path);
    const triangles = data.readUInt32LE(80);
    expect(triangles).toBeGreaterThan(0);
    expect(data.length).toBe(84 + triangles * 50);

    let signedVolume = 0;
    for (let i = 0; i < triangles; i++) {
      const offset = 84 + i * 50 + 12;
      const ax = data.readFloatLE(offset),
        ay = data.readFloatLE(offset + 4),
        az = data.readFloatLE(offset + 8);
      const bx = data.readFloatLE(offset + 12),
        by = data.readFloatLE(offset + 16),
        bz = data.readFloatLE(offset + 20);
      const cx = data.readFloatLE(offset + 24),
        cy = data.readFloatLE(offset + 28),
        cz = data.readFloatLE(offset + 32);
      signedVolume +=
        (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
    }
    expect(Math.abs(signedVolume)).toBeCloseTo(volume, 3);
  });
}
