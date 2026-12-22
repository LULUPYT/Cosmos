import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { window.__COSMOS_TEST_MODE__ = true; });
  await page.goto('/');
  await expect(page.locator('#galaxy-select')).toBeVisible();
});

test('observatory reports created celestial objects and tracks new discoveries', async ({ page }) => {
  await page.locator('#open-observatory').click();
  await expect(page.locator('#observatory-panel')).toBeVisible();
  await expect(page.locator('#obs-stars')).toHaveText('0');
  await page.locator('#custom-star-name').fill('Вега-Тест');
  await page.locator('#create-star').click();
  await expect(page.locator('#obs-stars')).toHaveText('1');
  await expect(page.locator('#obs-body-list')).toContainText('Вега-Тест');
  await expect(page.locator('#obs-events')).toContainText('Обнаружена новая звезда');
  await page.keyboard.press('Escape');
  await expect(page.locator('#observatory-panel')).toBeHidden();
});

test('observatory reflects comet and asteroid belt creation in the galaxy save', async ({ page }) => {
  await page.locator('#open-observatory').click();
  await page.locator('#comet-name').fill('Комета-Орион');
  await page.locator('#create-comet').click();
  await page.locator('#belt-name').fill('Пояс-Орион');
  await page.locator('#create-belt').click();
  await page.locator('#refresh-observatory').click();
  await expect(page.locator('#obs-comets')).toHaveText('1');
  await expect(page.locator('#obs-belts')).toHaveText('1');
  await expect(page.locator('#obs-body-list')).toContainText('Комета-Орион');
  await expect(page.locator('#obs-body-list')).toContainText('Пояс-Орион');
  const saved=await page.evaluate(()=>{const catalog=JSON.parse(localStorage.getItem('cosmos-galaxies-v1'));const active=catalog.galaxies.find(galaxy=>galaxy.id===catalog.activeGalaxyId);return {comets:active.data.comets?.map(item=>item.name)||[],belts:active.data.asteroidBelts?.map(item=>item.name)||[]}});
  expect(saved.comets).toContain('Комета-Орион');
  expect(saved.belts).toContain('Пояс-Орион');
});
