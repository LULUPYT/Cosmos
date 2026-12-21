import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#galaxy-select')).toBeVisible();
  await expect(page.locator('#galaxy-count')).toContainText('01 / 12');
});

test('boots the universe without uncaught browser errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.reload();
  await expect(page.locator('#world-name')).toHaveText('EARTH SYSTEM');
  await expect(page.locator('#object-title')).toContainText('Earth');
  await page.waitForTimeout(500);
  expect(errors).toEqual([]);
});

test('switches modes and exposes the correct action controls', async ({ page }) => {
  await page.locator('[data-mode="destroyer"]').click();
  await expect(page.locator('#action-kicker')).toHaveText('DESTROYER MODE');
  await expect(page.locator('#destroy-actions')).toBeVisible();
  await page.locator('[data-mode="creator"]').click();
  await expect(page.locator('#creator-actions')).toBeVisible();
});

test('creates galaxies and remembers their selected atmosphere', async ({ page }) => {
  await page.locator('#create-galaxy').click();
  await expect(page.locator('#galaxy-count')).toContainText('02 / 12');
  await expect(page.locator('#galaxy-select option')).toHaveCount(2);
  await page.locator('#galaxy-theme').selectOption('emerald');
  await expect.poll(async () => page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('cosmos-galaxies-v1'));
    return data.galaxies.find(g => g.id === data.activeGalaxyId)?.theme;
  })).toBe('emerald');
  await page.reload();
  await expect(page.locator('#galaxy-theme')).toHaveValue('emerald');
});

test('creates a star and restores it from the local galaxy save', async ({ page }) => {
  await page.locator('#create-star').click();
  await expect(page.locator('#star-editor')).toBeVisible();
  await expect(page.locator('#object-title')).toContainText('STAR');
  await page.locator('#save-world').click();
  await page.reload();
  await expect(page.locator('#galaxy-select')).toBeVisible();
  const savedStars = await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('cosmos-galaxies-v1'));
    return data.galaxies.find(g => g.id === data.activeGalaxyId).data.stars.length;
  });
  expect(savedStars).toBe(1);
});
