import { expect, test } from '@playwright/test';
import { newPlan } from './helpers';

test('choosing the main person of a couple puts their name first', async ({ page }) => {
  await newPlan(page);
  await page.getByTestId('tab-guests').click();
  await page.getByText('Adicionar convidado').click();
  await page.getByLabel('Nome', { exact: true }).fill('Roseli');
  await page.getByRole('button', { name: 'Pronto' }).click();
  await page.getByTestId('quick-add').fill('Claimir');
  await page.getByTestId('quick-add').press('Enter');
  await page.getByRole('button', { name: 'Editar Claimir' }).click();
  await expect(page.getByRole('button', { name: 'Adicionar acompanhante' })).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Ligar à família de' }).fill('Ros');
  await page.getByRole('option', { name: 'Roseli' }).click();
  await page.getByRole('button', { name: 'Confirmar' }).click();
  const household = page.getByTestId('household').locator('li');
  await expect(household).toHaveCount(2);
  // nobody chosen yet: by name, whichever guest is open
  await expect(household.first()).toContainText('Claimir');
  await household.filter({ hasText: 'Roseli' }).getByRole('button', { name: 'Tornar principal' }).click();
  await expect(household.first()).toContainText('Roseli');
  await expect(household.first()).toContainText('principal');
  await page.getByRole('button', { name: 'Pronto' }).click();

  await expect(page.getByTestId('guest-row').first()).toContainText('Roseli');
});
