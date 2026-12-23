import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { window.__COSMOS_TEST_MODE__ = true; });
  await page.goto('/');
  await expect(page.locator('#galaxy-select')).toBeVisible();
});

test('menu search filters navigation and restores every item when cleared', async ({ page }) => {
  const search=page.locator('#menu-search');
  const creator=page.locator('.nav-item[data-mode="creator"]');
  const observatory=page.locator('#open-observatory');
  await expect(creator).toBeVisible();
  await search.fill('обсерватория');
  await expect(observatory).toBeVisible();
  await expect(creator).toBeHidden();
  await search.fill('такого раздела нет');
  await expect(page.locator('#menu-search-empty')).toBeVisible();
  await search.fill('обсерватория');
  await page.locator('#menu-search-clear').click();
  await expect(creator).toBeVisible();
  await expect(observatory).toBeVisible();
  await page.keyboard.press('Control+k');
  await expect(search).toBeFocused();
});
