import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { newPlan } from './helpers';

async function download(page: Page, testId: string) {
  const [d] = await Promise.all([
    page.waitForEvent('download', { timeout: 30_000 }),
    page.getByTestId(testId).click(),
  ]);
  return readFileSync((await d.path())!);
}

test('exports produce real files', async ({ page }) => {
  await newPlan(page, true);
  await page.getByTestId('tab-export').click();
  expect((await download(page, 'export-xlsx')).subarray(0, 2).toString()).toBe('PK');
  expect((await download(page, 'export-png')).subarray(1, 4).toString()).toBe('PNG');
  const backup = JSON.parse((await download(page, 'export-json')).toString());
  expect(Object.keys(backup.doc.guests)).toHaveLength(396);
  expect(Object.keys(backup.doc.tables)).toHaveLength(54);
});

test('a backup opened on the start page becomes a plan with everyone at their table', async ({ page }) => {
  const seated = (id: string, groupId: string, seat: number) => ({
    id,
    firstName: 'João',
    lastName: 'Silva',
    groupId,
    rsvp: 'attending',
    tableId: 'm1',
    seat,
  });
  const doc = {
    name: 'Lista pronta',
    groups: {
      a: { id: 'a', name: 'Ana', color: '#e0801c' },
      b: { id: 'b', name: 'Bruno', color: '#2975d9' },
    },
    tables: {
      m1: { id: 'm1', name: 'Mesa 1', shape: 'round', x: 0, y: 0, w: 150, h: 150, capacity: 9 },
    },
    // same name under two graduates: must stay two people
    guests: { g1: seated('g1', 'a', 0), g2: seated('g2', 'b', 1) },
  };
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ doc })),
  });
  await page.waitForURL(/#\/e\//);
  await expect(page.getByTestId('seat-counts')).toContainText('2 na mesa');
  await page.getByTestId('legend').getByRole('button', { name: /Bruno/ }).click();
  await expect(page.getByTestId('legend-tables')).toContainText('Mesa 1 (1)');
});
