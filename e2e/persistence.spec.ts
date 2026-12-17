import { expect, test } from '@playwright/test';
import { newPlan } from './helpers';

test('autosaves and restores after reload; recent plans list', async ({ page }) => {
  await newPlan(page);
  await page.getByTestId('tab-guests').click();
  await page.getByText('Adicionar convidado').click();
  await page.getByLabel('Nome', { exact: true }).fill('Persisted');
  await page.getByLabel('Sobrenome').fill('Guest');
  await page.getByRole('button', { name: 'Pronto' }).click();
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-status', 'saved', { timeout: 10_000 });
  const url = page.url();
  await page.reload();
  await page.getByTestId('tab-guests').click();
  await expect(page.getByText('Persisted Guest')).toBeVisible();
  // the home page remembers the plan
  await page.goto('/');
  await expect(page.getByText('Planos recentes')).toBeVisible();
  await page
    .getByRole('button', { name: /Pode editar/ })
    .first()
    .click();
  await expect(page).toHaveURL(url);
});

test('two tabs editing the same plan merge their changes', async ({ page, context }) => {
  await newPlan(page);
  const url = page.url();
  const other = await context.newPage();
  await other.goto(url);
  await page.getByTestId('tab-guests').click();
  await other.getByTestId('tab-guests').click();
  await page.getByText('Adicionar convidado').click();
  await page.getByLabel('Nome', { exact: true }).fill('Alpha');
  await page.getByRole('button', { name: 'Pronto' }).click();
  await other.getByText('Adicionar convidado').click();
  await other.getByLabel('Nome', { exact: true }).fill('Beta');
  await other.getByRole('button', { name: 'Pronto' }).click();
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-status', 'saved', { timeout: 10_000 });
  await expect(other.getByTestId('save-status')).toHaveAttribute('data-status', 'saved', { timeout: 10_000 });
  await page.reload();
  await page.getByTestId('tab-guests').click();
  await expect(page.getByText('Alpha', { exact: true })).toBeVisible();
  await expect(page.getByText('Beta', { exact: true })).toBeVisible();
});

test('invalid link shows a friendly error', async ({ page }) => {
  await page.goto('/#/e/' + '0'.repeat(48));
  await expect(page.getByText('Não encontramos esse plano')).toBeVisible();
  await page.goto('/#/garbage');
  await expect(page.getByText('Este link não funciona')).toBeVisible();
});
