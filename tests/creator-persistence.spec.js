import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.__COSMOS_TEST_MODE__ = true;
    localStorage.setItem('cosmos-intro-seen-v1', '1');
  });
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', async route => {
    const localUrl = route.request().url().replace(
      'https://cdn.jsdelivr.net/npm/three@0.160.0/',
      'http://127.0.0.1:4173/__test_modules/three/'
    );
    const response = await page.request.get(localUrl);
    await route.fulfill({ response });
  });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const galaxySection = page.locator('.menu-section').filter({ has: page.locator('#galaxy-select') });
  const worldsSection = page.locator('.menu-section').filter({ has: page.locator('#creator-object-list') });
  for (const section of [galaxySection, worldsSection]) {
    if (await section.locator('summary').count()) {
      const isOpen = await section.evaluate(element => element.open);
      if (!isOpen) await section.locator('summary').click();
    }
  }
  await expect(page.locator('#galaxy-select')).toBeVisible();
  await expect(page.locator('#creator-object-list')).toBeVisible();
  expect(pageErrors, pageErrors.join('\\n')).toEqual([]);
  await expect.poll(() => page.evaluate(() => !!window.COSMOS_GAME), { timeout: 30000 }).toBe(true);
});

test('creates and restores large Creator planets with billion-scale civilization data', async ({ page }) => {
  const created = await page.evaluate(() => {
    const game = window.COSMOS_GAME;
    const name = 'Giant Creator World';
    if (!game.createPlanet({ name, color: '#7198c8', radius: 11.5, position: [18, 0, -12] })) {
      throw new Error('Could not create large planet');
    }
    return {
      planet: game.getPlanetDetails(name),
      civilization: game.getCivilizationSummary(name)
    };
  });

  expect(created.planet?.radius).toBe(11.5);
  expect(created.civilization.population).toBeGreaterThanOrEqual(1_000_000_000);
  await expect(page.locator('#civilization-population')).toContainText('млрд');
  await page.reload();
  const restored = await page.evaluate(() => ({
    planet: window.COSMOS_GAME.getPlanetDetails('Giant Creator World'),
    civilization: window.COSMOS_GAME.getCivilizationSummary('Giant Creator World')
  }));
  expect(restored.planet?.radius).toBe(11.5);
  expect(restored.civilization.population).toBe(created.civilization.population);
});

test('keeps Creator objects isolated per galaxy and restores linked objects after switching', async ({ page }) => {
  const created = await page.evaluate(() => {
    const game = window.COSMOS_GAME;
    const stars = [
      ['Persistence Star A', '#ffd28a', [5, 1, 0]],
      ['Persistence Star B', '#a8d7ff', [-5, 2, 1]],
      ['Persistence Star C', '#d2b2ff', [0, -2, 6]]
    ];
    for (const [name, color, position] of stars) {
      if (!game.createStar({ name, color, size: 0.8, brightness: 1.2, position })) {
        throw new Error('Could not create ' + name);
      }
    }
    if (!game.createPlanet({
      name: 'Persistence World',
      color: '#6e9fc8',
      radius: 1.7,
      position: [12, 0, 4],
      ring: true,
      clouds: false
    })) throw new Error('Could not create custom planet');
    game.addSatellite('Persistence World', {
      name: 'Persistence Moon',
      orbitRadius: 3.8,
      size: 0.3,
      speed: 0.012,
      color: '#c9d2df'
    });
    if (!game.getSatellites().some(item => item.name === 'Persistence Moon')) {
      throw new Error('Could not create satellite');
    }
    if (!game.createConstellation('Persistence Sky')) {
      throw new Error('Could not create constellation');
    }
    game.save();
    return {
      stars: game.getCreatedStars().map(star => star.name),
      planet: game.getPlanetDetails('Persistence World'),
      constellation: game.getConstellations().find(item => item.name === 'Persistence Sky'),
      satellites: game.getSatellites().map(item => item.name)
    };
  });

  expect(created.stars).toEqual([
    'Persistence Star A',
    'Persistence Star B',
    'Persistence Star C'
  ]);
  expect(created.planet?.name).toBe('Persistence World');
  expect(created.constellation?.stars).toHaveLength(3);
  expect(created.satellites).toContain('Persistence Moon');

  await page.locator('#create-galaxy').click();
  await expect.poll(() => page.evaluate(() => window.COSMOS_GAME.getActiveGalaxyId())).toBe('galaxy-2');

  const isolated = await page.evaluate(() => ({
    stars: window.COSMOS_GAME.getCreatedStars().map(star => star.name),
    customWorld: window.COSMOS_GAME.getPlanetDetails('Persistence World')
  }));
  expect(isolated.stars).not.toContain('Persistence Star A');
  expect(isolated.customWorld).toBeNull();

  await page.locator('#galaxy-select').selectOption('galaxy-home');
  const homeRestored = await page.evaluate(() => ({
    stars: window.COSMOS_GAME.getCreatedStars().map(star => star.name),
    planet: window.COSMOS_GAME.getPlanetDetails('Persistence World'),
    constellation: window.COSMOS_GAME.getConstellations().find(item => item.name === 'Persistence Sky'),
    satellites: window.COSMOS_GAME.getSatellites().map(item => item.name)
  }));
  expect(homeRestored.stars).toEqual(created.stars);
  expect(homeRestored.planet?.name).toBe('Persistence World');
  expect(homeRestored.constellation?.stars).toHaveLength(3);
  expect(homeRestored.satellites).toContain('Persistence Moon');

  await page.reload();
  const afterReload = await page.evaluate(() => ({
    activeGalaxy: window.COSMOS_GAME.getActiveGalaxyId(),
    stars: window.COSMOS_GAME.getCreatedStars().map(star => star.name),
    planet: window.COSMOS_GAME.getPlanetDetails('Persistence World'),
    constellation: window.COSMOS_GAME.getConstellations().find(item => item.name === 'Persistence Sky'),
    satellites: window.COSMOS_GAME.getSatellites().map(item => item.name)
  }));
  expect(afterReload.activeGalaxy).toBe('galaxy-home');
  expect(afterReload.stars).toEqual(created.stars);
  expect(afterReload.planet?.name).toBe('Persistence World');
  expect(afterReload.constellation?.stars).toHaveLength(3);
  expect(afterReload.satellites).toContain('Persistence Moon');
});

test('keeps the empty Creator preset available after switching galaxies and reloading', async ({ page }) => {
  await page.locator('#creator-scene-empty').click();
  expect(await page.evaluate(() => window.COSMOS_GAME.getCreatorScenePreset())).toBe('empty');

  await page.locator('#create-galaxy').click();
  await page.locator('#galaxy-select').selectOption('galaxy-home');
  await page.reload();

  expect(await page.evaluate(() => window.COSMOS_GAME.getCreatorScenePreset())).toBe('empty');
  expect(await page.evaluate(() => window.COSMOS_GAME.isPlanetVisible('Earth'))).toBe(false);
  expect(await page.evaluate(() => window.COSMOS_GAME.isGalaxyVisualVisible())).toBe(false);
});


test('rejects malformed Creator satellite records before galaxy restoration', async ({ page }) => {
  const result = await page.evaluate(() => {
    const game = window.COSMOS_GAME;
    const catalog = JSON.parse(localStorage.getItem('cosmos-galaxies-v1'));
    const active = catalog.galaxies.find(item => item.id === catalog.activeGalaxyId);
    const base = structuredClone(active.data);
    const validSatellite = {
      owner: base.planets[0].name,
      name: 'Validation Moon',
      orbitRadius: Math.max(base.planets[0].radius + 1.05, 2.05),
      size: 0.3,
      speed: 0.01,
      phase: 0,
      color: '#aabbcc',
      life: null
    };
    const check = satellites => game.validateSnapshot({ ...structuredClone(base), satellites });
    return {
      valid: check([validSatellite]),
      missingOwner: check([{ ...validSatellite, owner: 'Unknown World' }]),
      badRadius: check([{ ...validSatellite, orbitRadius: 999 }]),
      badSpeed: check([{ ...validSatellite, speed: 0 }]),
      badColor: check([{ ...validSatellite, color: 'not-a-color' }]),
      tooMany: check(Array.from({ length: 6 }, (_, index) => ({
        ...validSatellite,
        name: 'Moon ' + index
      }))),
      duplicateNameAllowed: check([
        validSatellite,
        { ...validSatellite }
      ]),
      badPhase: check([{ ...validSatellite, phase: Infinity }]),
      badLife: check([{ ...validSatellite, life: 'unknown-life-state' }])
    };
  });

  expect(result.valid).toBe(true);
  expect(result.missingOwner).toBe(false);
  expect(result.badRadius).toBe(false);
  expect(result.badSpeed).toBe(false);
  expect(result.badColor).toBe(false);
  expect(result.tooMany).toBe(false);
  expect(result.duplicateNameAllowed).toBe(true);
  expect(result.badPhase).toBe(false);
  expect(result.badLife).toBe(false);
});



test('rejects malformed civilization data in Creator snapshots', async ({ page }) => {
  const result = await page.evaluate(() => {
    const game = window.COSMOS_GAME;
    const catalog = JSON.parse(localStorage.getItem('cosmos-galaxies-v1'));
    const active = catalog.galaxies.find(item => item.id === catalog.activeGalaxyId);
    const base = structuredClone(active.data);
    const name = base.planets[0].name;
    const civilization = {
      level: 2,
      contacts: 3,
      population: 8200000000,
      settlements: 4,
      lastUpdated: Date.now(),
      events: [{ time: Date.now(), text: 'Valid event' }],
      tradePartners: [],
      diplomacyPartners: [],
      cityStyle: 'dome'
    };
    const check = state => game.validateSnapshot({
      ...structuredClone(base),
      civilizations: { [name]: state }
    });
    return {
      valid: check(civilization),
      excessivePopulation: check({ ...civilization, population: 99000000001 }),
      invalidLevel: check({ ...civilization, level: 6 }),
      excessiveEvents: check({ ...civilization, events: Array.from({ length: 9 }, () => ({ time: Date.now(), text: 'Event' })) }),
      unknownTradePartner: check({ ...civilization, tradePartners: ['Unknown World'] }),
      invalidCityStyle: check({ ...civilization, cityStyle: 'script' })
    };
  });
  expect(result.valid).toBe(true);
  expect(result.excessivePopulation).toBe(false);
  expect(result.invalidLevel).toBe(false);
  expect(result.excessiveEvents).toBe(false);
  expect(result.unknownTradePartner).toBe(false);
  expect(result.invalidCityStyle).toBe(false);
});

test('preserves an explicitly selected zero satellite phase', async ({ page }) => {
  const phase = await page.evaluate(() => {
    const game = window.COSMOS_GAME;
    const owner = game.getCurrentPlanet();
    game.addSatellite(owner, {
      name: 'Zero Phase Check',
      orbitRadius: 5,
      size: 0.3,
      speed: 0.01,
      phase: 0,
      color: '#aabbcc'
    });
    return game.getSatellites().find(item => item.name === 'Zero Phase Check')?.phase;
  });
  expect(phase).toBe(0);
});


test('shows Creator-owned objects in a selectable object browser', async ({ page }) => {
  await page.evaluate(() => {
    const game = window.COSMOS_GAME;
    game.createStar({ name: 'Browser Star', color: '#ffe0a3', size: 0.7, brightness: 1.1, position: [4, 2, -3] });
    game.createPlanet({ name: 'Browser Planet', color: '#76a9d8', radius: 1.6, position: [-7, 0, 5] });
  });
  const list = page.locator('#creator-object-list');
  await expect(list.locator('[data-object-name="Browser Star"]')).toBeVisible();
  await expect(list.locator('[data-object-name="Browser Planet"]')).toBeVisible();
  await expect(list.locator('[data-object-name="Browser Planet"]')).toContainText('РАДИУС 1.6');
  await expect(list.locator('[data-object-name="Browser Planet"]')).toContainText('млрд');
  await expect(list.locator('[data-object-name="Browser Star"]')).toContainText('РАЗМЕР 0.7');
  await list.locator('[data-object-name="Browser Star"]').click();
  await expect(page.locator('#star-editor')).toBeVisible();
  await expect(page.locator('#star-name')).toHaveValue('Browser Star');
  await list.locator('[data-object-name="Browser Planet"]').click();
  await expect(page.locator('#planet-editor')).toBeVisible();
  await expect(page.locator('#edit-name')).toHaveValue('Browser Planet');
});

test('exports a complete, validated backup of the galaxy catalog', async ({ page }) => {
  const result = await page.evaluate(() => {
    const game = window.COSMOS_GAME;
    const backup = game.buildGalaxyBackup();
    return {
      format: backup.format,
      version: backup.formatVersion,
      count: backup.galaxies.length,
      activeExists: backup.galaxies.some(g => g.id === backup.activeGalaxyId),
      valid: game.validateGalaxyBackup(backup),
      invalidActive: game.validateGalaxyBackup({ ...backup, activeGalaxyId: 'missing-galaxy' }),
      duplicateIds: game.validateGalaxyBackup({
        ...backup,
        galaxies: [...backup.galaxies, { ...backup.galaxies[0], name: 'Another name' }]
      }),
      invalidSnapshot: game.validateGalaxyBackup({
        ...backup,
        galaxies: backup.galaxies.map((g, index) => index ? g : { ...g, data: { version: 1, planets: [] } })
      })
    };
  });
  expect(result.format).toBe('COSMOS_GALAXY_BACKUP');
  expect(result.version).toBe(1);
  expect(result.count).toBeGreaterThan(0);
  expect(result.activeExists).toBe(true);
  expect(result.valid).toBe(true);
  expect(result.invalidActive).toBe(false);
  expect(result.duplicateIds).toBe(false);
  expect(result.invalidSnapshot).toBe(false);
});

test('creates a blank Creator galaxy with an editable seed world and persists new objects', async ({ page }) => {
  await page.locator('#creator-quick-empty-galaxy').click();
  await expect.poll(() => page.evaluate(() => window.COSMOS_GAME.getActiveGalaxyId())).toBe('galaxy-2');
  await expect(page.locator('#creator-scene-empty')).toHaveAttribute('aria-pressed', 'true');
  const initial = await page.evaluate(() => ({
    world: window.COSMOS_GAME.getPlanetDetails('Новый мир 2'),
    stars: window.COSMOS_GAME.getCreatedStars().map(star => star.name),
    preset: window.COSMOS_GAME.getCreatorScenePreset(),
    galaxyVisible: window.COSMOS_GAME.isGalaxyVisualVisible()
  }));
  expect(initial.world?.name).toBe('Новый мир 2');
  expect(initial.stars).toEqual([]);
  expect(initial.preset).toBe('empty');
  expect(initial.galaxyVisible).toBe(false);
  await page.evaluate(() => {
    const game = window.COSMOS_GAME;
    if (!game.createStar({ name: 'Blank Galaxy Star', color: '#ffe0a3', size: 0.8, brightness: 1.2, position: [3, 0, 0] })) throw new Error('Star creation failed');
    if (!game.createPlanet({ name: 'Blank Galaxy Planet', color: '#76a9d8', radius: 1.5, position: [-5, 0, 2] })) throw new Error('Planet creation failed');
    game.save();
  });
  await page.reload();
  const restored = await page.evaluate(() => ({
    active: window.COSMOS_GAME.getActiveGalaxyId(),
    world: window.COSMOS_GAME.getPlanetDetails('Новый мир 2'),
    extraWorld: window.COSMOS_GAME.getPlanetDetails('Blank Galaxy Planet'),
    stars: window.COSMOS_GAME.getCreatedStars().map(star => star.name),
    preset: window.COSMOS_GAME.getCreatorScenePreset()
  }));
  expect(restored.active).toBe('galaxy-2');
  expect(restored.world?.name).toBe('Новый мир 2');
  expect(restored.extraWorld?.name).toBe('Blank Galaxy Planet');
  expect(restored.stars).toContain('Blank Galaxy Star');
  expect(restored.preset).toBe('empty');
});


test('edits, saves and removes Creator stars and planets through the visible editors', async ({ page }) => {
  await page.locator('[data-mode="creator"]').click();
  await page.locator('#creator-scene-empty').click();
  await page.evaluate(() => {
    document.body.classList.remove('mobile-left-collapsed');
    const search = document.getElementById('menu-search');
    if (search) {
      search.value = '';
      search.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const list = document.getElementById('creator-object-list');
    const section = list?.closest('details.menu-section');
    if (section) {
      section.hidden = false;
      section.open = true;
    }
    if (list) list.hidden = false;
  });

  await page.locator('#custom-star-name').fill('Editor Star');
  await page.locator('#custom-star-color').fill('#ffcc88');
  await page.locator('#create-star').click();
  const starRow = page.locator('.creator-object-row[data-object-kind="star"]').filter({ hasText: 'Editor Star' });
  await expect(starRow).toBeVisible();
  await starRow.click();
  await expect(page.locator('#star-editor')).toBeVisible();
  await page.locator('#star-name').fill('Edited Star');
  await page.locator('#star-size').fill('0.9');
  await page.locator('#star-color').fill('#aaccff');
  await page.locator('#apply-star').click();
  await expect(page.locator('.creator-object-row[data-object-kind="star"]')).toContainText('Edited Star');
  await expect.poll(() => page.evaluate(() => window.COSMOS_GAME.getCreatedStars().some(star => star.name === 'Edited Star' && star.size === 0.9 && star.color.toLowerCase() === '#aaccff'))).toBe(true);

  await page.locator('#custom-planet-name').fill('Editor Planet');
  await page.locator('#create-planet').click();
  const planetRow = page.locator('.creator-object-row[data-object-kind="planet"]').filter({ hasText: 'Editor Planet' });
  await expect(planetRow).toBeVisible();
  await planetRow.click();
  await expect(page.locator('#planet-editor')).toBeVisible();
  await page.locator('#edit-name').fill('Edited Planet');
  await page.locator('#edit-size').fill('2.8');
  await page.locator('#edit-color').fill('#77aa99');
  await page.locator('#apply-planet').click();
  await expect(page.locator('.creator-object-row[data-object-kind="planet"]')).toContainText('Edited Planet');
  await expect.poll(() => page.evaluate(() => window.COSMOS_GAME.getPlanetDetails('Edited Planet')?.radius)).toBe(2.8);

  await page.reload();
  await page.evaluate(() => {
    document.body.classList.remove('mobile-left-collapsed');
    const search = document.getElementById('menu-search');
    if (search) {
      search.value = '';
      search.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const list = document.getElementById('creator-object-list');
    const section = list?.closest('details.menu-section');
    if (section) {
      section.hidden = false;
      section.open = true;
    }
    if (list) list.hidden = false;
  });
  await expect.poll(() => page.evaluate(() => window.COSMOS_GAME.getCreatedStars().some(star => star.name === 'Edited Star'))).toBe(true);
  await expect.poll(() => page.evaluate(() => window.COSMOS_GAME.getPlanetDetails('Edited Planet')?.radius)).toBe(2.8);

  const restoredStar = page.locator('.creator-object-row[data-object-kind="star"]').filter({ hasText: 'Edited Star' });
  await restoredStar.click();
  await page.locator('#remove-star').click();
  await expect.poll(() => page.evaluate(() => window.COSMOS_GAME.getCreatedStars().some(star => star.name === 'Edited Star'))).toBe(false);

  await page.locator('#remove-created-planet').click();
  await expect.poll(() => page.evaluate(() => window.COSMOS_GAME.getPlanetDetails('Edited Planet'))).toBe(null);
});
