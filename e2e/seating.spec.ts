import { expect, test } from '@playwright/test';
import { center, dragTo, newPlan, seat } from './helpers';

test.beforeEach(async ({ page }) => {
  await newPlan(page, true);
  await expect(page.getByTestId('tab-seating')).toHaveAttribute('aria-selected', 'true');
});

test('drag a guest from the list onto a specific seat', async ({ page }) => {
  const guest = page.getByTestId('sidebar-guest').first();
  const id = await guest.getAttribute('data-guest-id');
  const target = seat(page, 'Mesa 1', 3);
  await dragTo(page, await center(guest), await center(target));
  await expect(target).toHaveAttribute('data-guest', id!);
  await expect(page.getByTestId('seat-counts')).toContainText('1 na mesa');
});

test('tap a guest, then tap a seat (no-drag alternative)', async ({ page }) => {
  const guest = page.getByTestId('sidebar-guest').first();
  const id = await guest.getAttribute('data-guest-id');
  await guest.click();
  await expect(page.getByTestId('armed-banner')).toBeVisible();
  await seat(page, 'Mesa 2', 0).click();
  await expect(seat(page, 'Mesa 2', 0)).toHaveAttribute('data-guest', id!);
  await expect(page.getByTestId('armed-banner')).toBeHidden();
});

test('keyboard: pick up a guest with Enter and seat them with Enter', async ({ page }) => {
  const guest = page.getByTestId('sidebar-guest').first();
  const id = await guest.getAttribute('data-guest-id');
  await guest.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('armed-banner')).toBeVisible();
  const table = page.locator('g[data-kind="table"][aria-label^="Mesa 4,"]');
  await table.focus();
  await page.keyboard.press('Enter');
  await expect(table.locator(`g[data-guest="${id}"]`)).toHaveCount(1);
});

test('a broken "must not sit together" rule shows as a conflict', async ({ page }) => {
  await expect(page.getByTestId('conflicts-btn')).toContainText('Sem conflitos');
  await page.getByRole('button', { name: 'Regras' }).click();
  for (const [field, name] of [
    ['Primeiro convidado', 'Paulo Silva A.'],
    ['Segundo convidado', 'Vera Silva A.'],
  ]) {
    await page.getByRole('combobox', { name: field }).fill(name);
    await page.getByRole('option', { name }).click();
  }
  await page.getByTestId('add-rule').click();
  await page.keyboard.press('Escape');
  for (const [i, name] of ['Paulo Silva A.', 'Vera Silva A.'].entries()) {
    await page.getByTestId('sidebar-search').fill(name);
    await page.getByTestId('sidebar-guest').first().click();
    await seat(page, 'Mesa 14', i).click();
  }
  await expect(page.getByTestId('conflicts-btn')).toContainText('1 conflito');
  await page.getByTestId('conflicts-btn').click();
  await expect(page.getByTestId('conflicts-panel')).toContainText(
    'Paulo Silva A. e Vera Silva A. não podem sentar na mesma mesa',
  );
  // undo fixes it
  await page.keyboard.press('Control+z');
  await expect(page.getByTestId('conflicts-btn')).toContainText('Sem conflitos');
});

test('picking a graduate highlights only their guests and lists their tables', async ({ page }) => {
  const ids = async (name: string) => {
    await page.getByTestId('legend').getByRole('button', { name }).click();
    const id = (await page.getByTestId('sidebar-guest').first().getAttribute('data-guest-id'))!;
    return id;
  };
  const ana = await ids('Ana');
  await page.getByTestId('sidebar-guest').first().click();
  await seat(page, 'Mesa 14', 0).click();
  const bruno = await ids('Bruno');
  await page.getByTestId('sidebar-guest').first().click();
  await seat(page, 'Mesa 14', 1).click();

  // Bruno is highlighted now
  await expect(page.locator(`g[data-guest="${bruno}"]`)).toHaveAttribute('opacity', '1');
  await expect(page.locator(`g[data-guest="${ana}"]`)).toHaveAttribute('opacity', '0.15');
  await expect(page.getByTestId('legend-tables')).toContainText('Mesa 14 (1)');
  await expect(page.getByTestId('legend-tables')).toContainText('65 sem mesa');
  // clicking again shows everyone
  await page.getByTestId('legend').getByRole('button', { name: 'Bruno' }).click();
  await expect(page.locator(`g[data-guest="${ana}"]`)).toHaveAttribute('opacity', '1');
  await expect(page.getByTestId('legend-tables')).toHaveCount(0);
});

test('auto-seat produces a preview that can be accepted', async ({ page }) => {
  await page.getByTestId('autoseat-open').click();
  await page.getByTestId('autoseat-run').click();
  await expect(page.getByTestId('preview-banner')).toBeVisible({ timeout: 30_000 });
  const score = Number(await page.getByTestId('preview-score').textContent());
  expect(score).toBeGreaterThan(60);
  await page.getByTestId('preview-accept').click();
  await expect(page.getByTestId('seat-counts')).toContainText('0 sem mesa');
  await expect(page.getByTestId('conflicts-btn')).toContainText('Sem conflitos');
});

test('view-only link cannot edit', async ({ page, context }) => {
  await page.getByTestId('sidebar-guest').first().click();
  await seat(page, 'Mesa 14', 0).click();
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-status', 'saved');
  await page.getByTestId('share-btn').click();
  const viewUrl = await page.getByTestId('view-link').inputValue();
  const viewer = await context.newPage();
  await viewer.goto(viewUrl);
  await expect(viewer.getByTestId('save-status')).toHaveAttribute('data-status', 'readonly');
  await expect(viewer.getByTestId('tab-guests')).toHaveCount(0);
  await expect(viewer.getByTestId('autoseat-open')).toHaveCount(0);
  await viewer.getByRole('button', { name: 'Na mesa', exact: true }).click();
  await viewer.getByTestId('sidebar-guest').first().click();
  await expect(viewer.getByTestId('guest-seat-info')).toContainText('Mesa 14');
});

test('searching for one person of a couple lists them once and leaves no stale rows', async ({ page }) => {
  const rows = page.getByTestId('sidebar-guest');
  const ids = () => rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-guest-id')));
  await expect(rows).toHaveCount(396);
  await page.getByTestId('sidebar-search').fill('João');
  await expect(rows).toHaveCount(36); // one João per surname and graduate; each is half of a couple
  await page.getByTestId('sidebar-search').fill('Rita');
  await expect(rows).toHaveCount(36);
  await page.getByTestId('sidebar-search').fill('');
  await expect(rows).toHaveCount(396);
  expect(new Set(await ids()).size).toBe(396);
});
