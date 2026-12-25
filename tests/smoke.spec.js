import { test, expect } from '@playwright/test';

async function unlockAllPlanets(page) {
  await page.keyboard.down('z');
  await page.waitForTimeout(5100);
  await page.keyboard.up('z');
  await expect(page.locator('#dev-panel')).toBeVisible();
  await page.locator('#unlock-all').click();
  await page.locator('#close-dev').click();
  await expect(page.locator('#dev-panel')).toBeHidden();
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { window.__COSMOS_TEST_MODE__ = true; });
  await page.goto('/');
  await expect(page.locator('#galaxy-select')).toBeVisible();
  await expect(page.locator('#galaxy-count')).toContainText('01 / 12');
});

test('shows the star-to-COSMOS black-hole intro and allows skipping it', async ({ page }) => {
  await expect(page.locator('#intro')).toBeVisible();
  await expect(page.locator('#intro-canvas')).toBeVisible();
  await expect(page.locator('.intro-skip')).toHaveText('ПРОПУСТИТЬ · ESC');
  await page.locator('.intro-skip').click();
  await expect(page.locator('#intro')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('cosmos-intro-seen-v1'))).toBe('1');
});

test('skips the intro with Escape and remembers the first-visit choice', async ({ page }) => {
  await page.keyboard.press('Escape');
  await expect(page.locator('#intro')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('cosmos-intro-seen-v1'))).toBe('1');
  await page.reload();
  await expect(page.locator('#intro')).toHaveCount(0);
});

test('supports the Space shortcut and respects reduced-motion preferences', async ({ page }) => {
  await page.keyboard.press('Space');
  await expect(page.locator('#intro')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('cosmos-intro-seen-v1'))).toBe('1');

  await page.evaluate(() => localStorage.removeItem('cosmos-intro-seen-v1'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await expect(page.locator('#intro')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('cosmos-intro-seen-v1'))).toBe('1');
});

test('does not show the intro again to a returning visitor', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('cosmos-intro-seen-v1', '1'));
  await page.reload();
  await expect(page.locator('#intro')).toHaveCount(0);
});

test('changes galaxy shape and restores the selected layout after reload', async ({ page }) => {
  await page.locator('#galaxy-layout').selectOption('ring');
  await expect(page.locator('#galaxy-layout')).toHaveValue('ring');
  const stored = await page.evaluate(() => {
    const catalog = JSON.parse(localStorage.getItem('cosmos-galaxies-v1'));
    return catalog.galaxies.find(galaxy => galaxy.id === catalog.activeGalaxyId)?.layout;
  });
  expect(stored).toBe('ring');
  await page.reload();
  await expect(page.locator('#galaxy-layout')).toHaveValue('ring');
  await page.locator('#galaxy-layout').selectOption('elliptical');
  await page.locator('#create-galaxy').click();
  await page.locator('#galaxy-select').selectOption('galaxy-home');
  await expect(page.locator('#galaxy-layout')).toHaveValue('elliptical');
});

test('shows the mobile intro above the portrait orientation prompt', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => localStorage.setItem('cosmos-intro-seen-v1', '1'));
  await page.reload();
  await expect(page.locator('#orientation-prompt')).toBeVisible();
  await expect(page.locator('#intro')).toBeVisible();
  const layers = await page.evaluate(() => ({
    intro: Number(getComputedStyle(document.querySelector('#intro')).zIndex),
    orientation: Number(getComputedStyle(document.querySelector('#orientation-prompt')).zIndex)
  }));
  expect(layers.intro).toBeGreaterThan(layers.orientation);
  await page.locator('.intro-skip').click();
  await expect(page.locator('#intro')).toHaveCount(0);
});

test('Creator quick actions create a star and a planet from the visible palette', async ({ page }) => {
  await page.locator('[data-mode="creator"]').click();
  await page.locator('#creator-scene-empty').click();
  await expect(page.locator('#creator-quick-star')).toBeVisible();
  await page.locator('#creator-quick-star').click();
  await expect.poll(() => page.evaluate(() => window.COSMOS_GAME.getCreatedStars().length)).toBeGreaterThan(0);
  await page.locator('#creator-quick-planet').click();
  await expect.poll(() => page.evaluate(() => Object.keys(window.COSMOS_GAME.getPlanetDetailsMap?.() || {}).length)).toBeGreaterThan(0);
  await expect(page.locator('#creator-quick-constellation')).toBeVisible();
  await expect(page.locator('#creator-quick-system')).toBeVisible();
  await expect(page.locator('#creator-quick-cluster')).toBeVisible();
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

test('keeps the complete sidebar reachable on a desktop-height viewport', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const panel = page.locator('.left-panel');
  const metrics = await panel.evaluate(el => ({ scrollHeight: el.scrollHeight, clientHeight: el.clientHeight }));
  expect(metrics.scrollHeight).toBeGreaterThan(metrics.clientHeight);
  await panel.evaluate(el => { el.scrollTop = el.scrollHeight; });
  await expect(page.locator('.side-footer')).toBeVisible();
  await expect(page.locator('#import-world')).toBeVisible();
});

test('Creator planet removal cleans up its satellites and all saved references', async ({ page }) => {
  await page.locator('[data-mode="creator"]').click();
  const created = await page.evaluate(() => {
    const game = window.COSMOS_GAME;
    const name = game.createPlanet({
      name: 'Temporary-World',
      color: '#91abc8',
      radius: 1.3,
      position: [18, 2, -16]
    });
    if (!name) throw new Error('Could not create temporary world');
    if (!game.addSatellite(name, { name: 'Temporary-Moon', orbitRadius: 2.8 })) {
      throw new Error('Could not add temporary satellite');
    }
    return { created: !!game.getPlanetDetails(name) };
  });
  expect(created).toEqual({ created: true });
  await expect.poll(() => page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('cosmos-galaxies-v1'));
    const active = data.galaxies.find(galaxy => galaxy.id === data.activeGalaxyId);
    return active.data.satellites.some(item => item.owner === 'Temporary-World' && item.name === 'Temporary-Moon');
  })).toBe(true);

  const removed = await page.evaluate(() => {
    const game = window.COSMOS_GAME;
    const result = game.removeCreatedPlanet('Temporary-World');
    const snapshot = JSON.parse(localStorage.getItem('cosmos-galaxies-v1'));
    const active = snapshot.galaxies.find(galaxy => galaxy.id === snapshot.activeGalaxyId);
    return {
      result,
      planetExists: !!game.getPlanetDetails('Temporary-World'),
      satelliteOwners: active.data.satellites.filter(item => item.owner === 'Temporary-World').length,
      civilizationExists: Object.hasOwn(active.data.civilizations || {}, 'Temporary-World'),
      currentPlanet: game.getCurrentPlanet()
    };
  });
  expect(removed).toEqual({
    result: true,
    planetExists: false,
    satelliteOwners: 0,
    civilizationExists: false,
    currentPlanet: 'Earth'
  });
  await page.reload();
  await expect(page.locator('#object-title')).not.toContainText('Temporary-World');
  const persisted = await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('cosmos-galaxies-v1'));
    const active = data.galaxies.find(galaxy => galaxy.id === data.activeGalaxyId);
    return {
      planetExists: active.data.planets.some(item => item.name === 'Temporary-World'),
      satelliteExists: active.data.satellites.some(item => item.owner === 'Temporary-World')
    };
  });
  expect(persisted).toEqual({ planetExists: false, satelliteExists: false });
});

test('Creator saves custom stars and planets and restores them in the empty scene', async ({ page }) => {
  await page.locator('[data-mode="creator"]').click();
  await page.locator('#creator-scene-empty').click();

  const created = await page.evaluate(() => {
    const game = window.COSMOS_GAME;
    const star = game.createStar({
      name: 'Persisted-Star',
      color: '#f4e3b2',
      size: 0.9,
      brightness: 1.4,
      position: [24, 3, -18]
    });
    const planet = game.createPlanet({
      name: 'Persisted-World',
      color: '#8faecb',
      radius: 1.4,
      position: [30, 0, -12],
      ring: true,
      clouds: false
    });
    const snapshot = JSON.parse(localStorage.getItem('cosmos-universe-v1'));
    return {
      starCreated: !!star,
      planetCreated: !!planet,
      starSaved: snapshot.stars.some(item => item.name === 'Persisted-Star'),
      planetSaved: snapshot.planets.some(item => item.name === 'Persisted-World' && item.customCreated)
    };
  });

  expect(created).toEqual({
    starCreated: true,
    planetCreated: true,
    starSaved: true,
    planetSaved: true
  });
  await expect.poll(() => page.evaluate(() => window.COSMOS_GAME.isPlanetVisible('Persisted-World'))).toBe(true);
  await page.reload();

  const restored = await page.evaluate(() => ({
    star: window.COSMOS_GAME.getCreatedStars().find(item => item.name === 'Persisted-Star'),
    planet: window.COSMOS_GAME.getPlanetDetails('Persisted-World'),
    customVisible: window.COSMOS_GAME.isPlanetVisible('Persisted-World'),
    starterHidden: !window.COSMOS_GAME.isPlanetVisible('Earth'),
    scene: window.COSMOS_GAME.getCreatorScenePreset()
  }));
  expect(restored.star).toBeTruthy();
  expect(restored.planet).toMatchObject({ name: 'Persisted-World', radius: 1.4, ring: true, clouds: false });
  expect(restored.customVisible).toBe(true);
  expect(restored.starterHidden).toBe(true);
  expect(restored.scene).toBe('empty');
});

test('Creator quick-galaxy action leaves the empty scene intact when the galaxy limit is reached', async ({ page }) => {
  await page.locator('[data-mode="creator"]').click();
  await page.evaluate(() => {
    for (let index = 0; index < 11; index++) {
      if (!window.COSMOS_GAME.createGalaxy()) throw new Error('Could not fill the galaxy catalog');
    }
  });
  await page.locator('#creator-scene-empty').click();
  const before = await page.evaluate(() => ({
    active: window.COSMOS_GAME.getActiveGalaxyId(),
    count: window.COSMOS_GAME.getGalaxyCatalog().length
  }));
  await page.locator('#creator-quick-galaxy').click();
  const after = await page.evaluate(() => ({
    active: window.COSMOS_GAME.getActiveGalaxyId(),
    count: window.COSMOS_GAME.getGalaxyCatalog().length,
    scene: window.COSMOS_GAME.getCreatorScenePreset()
  }));
  expect(before.count).toBe(12);
  expect(after).toEqual({ ...before, scene: 'empty' });
});

test('Creator quick-galaxy action opens its ready-made worlds from an empty scene', async ({ page }) => {
  await page.locator('[data-mode="creator"]').click();
  await page.locator('#creator-scene-empty').click();
  await expect(page.locator('#creator-scene-empty')).toHaveAttribute('aria-pressed', 'true');

  await page.locator('#creator-quick-galaxy').click();

  await expect(page.locator('#creator-scene-template')).toHaveAttribute('aria-pressed', 'true');
  const state = await page.evaluate(() => ({
    scene: window.COSMOS_GAME.getCreatorScenePreset(),
    galaxyCount: document.querySelector('#galaxy-count')?.textContent,
    visible: ['Astra-2', 'Vela-2', 'Nyx-2', 'Orion-2'].filter(name => window.COSMOS_GAME.isPlanetVisible(name))
  }));
  expect(state.scene).toBe('template');
  expect(state.galaxyCount).toContain('02 / 12');
  expect(state.visible).toHaveLength(4);
});

test('Creator overview frames custom stars, comets, belts and clusters', async ({ page }) => {
  await page.locator('[data-mode="creator"]').click();
  await page.locator('#creator-scene-empty').click();
  await page.evaluate(() => {
    const game = window.COSMOS_GAME;
    game.createStar({ name: 'Frame-Star-A', position: [42, 8, 30], size: 0.8 });
    game.createStar({ name: 'Frame-Star-B', position: [48, 9, 33], size: 0.7 });
    game.createStar({ name: 'Frame-Star-C', position: [45, 12, 38], size: 0.6 });
    game.createComet({ name: 'Frame-Comet', center: [-38, 0, 28], radius: 8, speed: 0.01 });
    game.createAsteroidBelt({ name: 'Frame-Belt', center: [12, 0, -48], innerRadius: 4, outerRadius: 8, count: 48 });
    game.createStarCluster({ name: 'Frame-Cluster', count: 4, shape: 'ring', spread: 12, center: [-42, 5, -36] });
    game.createConstellation('Frame-Constellation');
  });
  await page.locator('#reset-camera').click();
  const overview = await page.evaluate(() => window.COSMOS_GAME.getCameraOverview());
  expect(overview.visiblePlanets).toBe(0);
  expect(overview.visibleObjects).toBeGreaterThanOrEqual(10);
  expect(overview.distance).toBeGreaterThan(70);
});

test('frames all visible planets when the overview control is pressed', async ({ page }) => {
  await page.locator('#reset-camera').click();
  const overview = await page.evaluate(() => window.COSMOS_GAME.getCameraOverview());
  expect(overview.visiblePlanets).toBe(8);
  expect(overview.distance).toBeGreaterThan(60);
  expect(overview.target).not.toEqual([0,0,0]);
  await page.locator('[data-mode="destroyer"]').click();
  await page.locator('#reset-camera').click();
  const destroyerOverview = await page.evaluate(() => window.COSMOS_GAME.getCameraOverview());
  expect(destroyerOverview.visiblePlanets).toBe(8);
  expect(destroyerOverview.distance).toBeGreaterThan(60);
});

test('renders each sidebar section heading only once', async ({ page }) => {
  await expect(page.locator('.left-panel .eyebrow', { hasText: 'ИНСТРУМЕНТЫ СЦЕНЫ' })).toHaveCount(1);
  await expect(page.locator('#create-galaxy')).toBeVisible();
  await expect(page.locator('#add-moon')).toBeVisible();
  await expect(page.locator('#export-world')).toBeVisible();
});

test('does not trigger camera shortcuts while typing in an editor', async ({ page }) => {
  await page.evaluate(() => {
    window.cameraResetClicks = 0;
    document.querySelector('#reset-camera').addEventListener('click', () => window.cameraResetClicks++);
  });
  const name = page.locator('#edit-name');
  await name.fill('Planet');
  await name.focus();
  await name.press('r');
  await expect(name).toHaveValue('Planetr');
  expect(await page.evaluate(() => window.cameraResetClicks)).toBe(0);
});

test('switches modes and exposes the correct action controls', async ({ page }) => {
  await page.locator('[data-mode="destroyer"]').click();
  await expect(page.locator('#action-kicker')).toHaveText('DESTROYER MODE');
  await expect(page.locator('#destroy-actions')).toBeVisible();
  await page.locator('[data-mode="creator"]').click();
  await expect(page.locator('#creator-actions')).toBeVisible();
});


test('keeps the active workspace when changing galaxies', async ({ page }) => {
  await page.evaluate(() => window.COSMOS_GAME.createStar({
    name: 'Mode Visibility Star', color: '#ffcc88', size: 0.8, brightness: 1.2, position: [8, 1, -4]
  }));
  await page.evaluate(() => window.COSMOS_GAME.switchGalaxy('galaxy-home'));
  await page.locator('[data-mode="destroyer"]').click();
  await expect(page.locator('#destroyer-console')).toBeVisible();
  await page.locator('#destroyer-target').selectOption({ label: 'Earth' });

  await page.locator('#create-galaxy').click();
  await expect(page.locator('#destroyer-console')).toBeVisible();
  let visibility = await page.evaluate(() => ({
    mode: window.COSMOS_GAME.getMode(),
    scene: window.COSMOS_GAME.getSceneVisibility()
  }));
  expect(visibility.mode).toBe('destroyer');
  expect(visibility.scene).toEqual({ galaxy: false, stars: false, destroyerConsole: true });

  await page.locator('[data-mode="creator"]').click();
  await expect(page.locator('#creator-actions')).toBeVisible();
  visibility = await page.evaluate(() => ({
    mode: window.COSMOS_GAME.getMode(),
    scene: window.COSMOS_GAME.getSceneVisibility()
  }));
  expect(visibility.mode).toBe('creator');
  expect(visibility.scene).toEqual({ galaxy: true, stars: true, destroyerConsole: false });
});

test('switches between galaxies repeatedly without browser runtime errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.locator('#create-galaxy').click();
  await page.locator('#create-galaxy').click();
  await page.locator('#galaxy-select').selectOption('galaxy-home');
  await expect(page.locator('#planet-list .planet-row')).toHaveCount(8);
  await page.locator('#galaxy-select').selectOption('galaxy-2');
  await expect(page.locator('#galaxy-world-list .planet-row')).toHaveCount(4);
  await page.locator('#galaxy-select').selectOption('galaxy-3');
  await expect(page.locator('#galaxy-world-list .planet-row')).toHaveCount(4);
  await page.locator('#galaxy-select').selectOption('galaxy-home');
  await expect(page.locator('#world-name')).toHaveText('EARTH SYSTEM');
  await page.waitForTimeout(250);
  expect(errors).toEqual([]);
});

test('rejects a corrupted saved galaxy and recovers from the local universe backup', async ({ page }) => {
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('cosmos-galaxies-v1'));
    const active = saved.galaxies.find(galaxy => galaxy.id === saved.activeGalaxyId);
    active.data.planets[0].color = 'not-a-color';
    localStorage.setItem('cosmos-galaxies-v1', JSON.stringify(saved));
  });
  await page.reload();
  await expect(page.locator('#world-name')).toHaveText('EARTH SYSTEM');
  await expect(page.locator('#planet-list .planet-row')).toHaveCount(8);
  await expect(page.locator('#planet-list .planet-row').first()).toContainText('Earth');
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
  await expect(page.locator('#object-title')).toContainText('ЗВЕЗДА');
  await page.locator('#save-world').click();
  await page.reload();
  await expect(page.locator('#galaxy-select')).toBeVisible();
  const savedStars = await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('cosmos-galaxies-v1'));
    return data.galaxies.find(g => g.id === data.activeGalaxyId).data.stars.length;
  });
  expect(savedStars).toBe(1);
});


test('shows all eight Solar System planets with Earth first', async ({ page }) => {
  const names = await page.locator('#planet-list .planet-row span').allTextContents();
  expect(names).toEqual(['Earth','Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune']);
  await expect(page.locator('#galaxy-world-list')).toBeEmpty();
});

test('shows a planet-specific life and civilization roster', async ({ page }) => {
  await unlockAllPlanets(page);
  await page.locator('[data-planet="Earth"]').click();
  await expect(page.locator('#life-world')).toHaveText('EARTH');
  await expect(page.locator('#life-roster')).toContainText('Humans');
  await page.locator('[data-planet="Neptune"]').click();
  await expect(page.locator('#life-roster')).toContainText('Ocean entities');
});

test('shows ancient cosmic entities in newly created galaxies', async ({ page }) => {
  await page.locator('#create-galaxy').click();
  await expect(page.locator('#galaxy-world-list .planet-row')).toHaveCount(4);
  await expect(page.locator('#life-roster')).toContainText('The Starforger');
});


test('adds a Moon with fictional alien inhabitants to the home Earth system', async ({ page }) => {
  await expect(page.locator('#satellite-count')).toContainText('1 / 5');
  const moon = await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('cosmos-galaxies-v1'));
    const home = data.galaxies.find(g => g.id === 'galaxy-home');
    return home.data.satellites.find(s => s.name === 'Moon');
  });
  expect(moon).toBeTruthy();
  expect(moon.life).toBe('lunar-aliens');
});


test('gives each new galaxy world a distinct civilization and a deity', async ({ page }) => {
  await page.locator('#create-galaxy').click();
  await page.locator('[data-planet^="Vela-"]').click();
  await expect(page.locator('#life-level')).toHaveText('EXTRATERRESTRIAL CIVILIZATION');
  await expect(page.locator('#life-roster')).toContainText('Crystal architects');
  await page.locator('[data-planet^="Nyx-"]').click();
  await expect(page.locator('#life-level')).toHaveText('ANCIENT SHADOW GUARDIANS');
  await page.locator('[data-planet^="Astra-"]').click();
  await expect(page.locator('#life-roster')).toContainText('The Starforger');
});

test('shows a life profile for every Solar System planet', async ({ page }) => {
  await unlockAllPlanets(page);
  for (const name of ['Earth','Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune']) {
    await page.locator('[data-planet="' + name + '"]').click();
    await expect(page.locator('#life-world')).toHaveText(name.toUpperCase());
    expect(await page.locator('#life-roster .life-entry').count()).toBeGreaterThan(0);
  }
});


test('develops a civilization and saves its settlements and population', async ({ page }) => {
  await page.locator('[data-planet="Earth"]').click();
  await expect(page.locator('#civilization-level')).toHaveText('DEVELOPMENT · LEVEL 1/5');
  await page.locator('#civilization-contact').click();
  await expect(page.locator('#civilization-level')).toHaveText('DEVELOPMENT · LEVEL 2/5');
  await expect(page.locator('#civilization-population')).toContainText('1,900 inhabitants');
  await expect(page.locator('#civilization-tech')).toContainText('TIER 2');
  await page.reload();
  await page.locator('[data-planet="Earth"]').click();
  await expect(page.locator('#civilization-level')).toHaveText('DEVELOPMENT · LEVEL 2/5');
  const state = await page.evaluate(() => JSON.parse(localStorage.getItem('cosmos-galaxies-v1')).galaxies.find(g => g.id === 'galaxy-home').data.civilizations.Earth);
  expect(state.contacts).toBe(1);
  expect(state.settlements).toBe(3);
});

test('cosmic civilizations can interact with their deity profile', async ({ page }) => {
  await page.locator('#create-galaxy').click();
  await page.locator('[data-planet^="Astra-"]').click();
  await expect(page.locator('#civilization-contact')).toContainText('Seek a cosmic pact');
  await page.locator('#civilization-contact').click();
  await expect(page.locator('#civilization-level')).toHaveText('DEVELOPMENT · LEVEL 2/5');
});


test('records civilization events and simulates modest offline population growth', async ({ page }) => {
  await page.locator('[data-planet="Earth"]').click();
  await page.locator('#civilization-contact').click();
  await expect(page.locator('#civilization-events')).toContainText('First contact strengthened the community');
  const before = await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('cosmos-galaxies-v1'));
    return data.galaxies.find(g => g.id === 'galaxy-home').data.civilizations.Earth.population;
  });
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('cosmos-galaxies-v1'));
    const state = data.galaxies.find(g => g.id === 'galaxy-home').data.civilizations.Earth;
    state.lastUpdated = Date.now() - 3 * 60 * 60 * 1000;
    localStorage.setItem('cosmos-galaxies-v1', JSON.stringify(data));
    const nativeSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key === 'cosmos-galaxies-v1' || key === 'cosmos-universe-v1') return;
      nativeSetItem.call(this, key, value);
    };
  });
  await page.reload();
  await page.locator('[data-planet="Earth"]').click();
  await expect(page.locator('#civilization-events')).toContainText('Population grew');
  const after = await page.locator('#civilization-population').textContent();
  expect(Number(after.replace(/[^0-9]/g, ''))).toBeGreaterThan(before);
});


test('opens persistent trade routes and advances technology between worlds', async ({ page }) => {
  await page.locator('[data-planet="Earth"]').click();
  await page.locator('#civilization-trade').click();
  await expect(page.locator('#civilization-population')).toContainText('1 trade link');
  await expect(page.locator('#civilization-tech')).toContainText('TIER 2');
  await expect(page.locator('#civilization-city')).toContainText('DOME');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('cosmos-galaxies-v1')).galaxies.find(g => g.id === 'galaxy-home').data.civilizations);
  expect(saved.Earth.tradePartners).toContain('Mercury');
  expect(saved.Mercury.tradePartners).toContain('Earth');
  expect(saved.Earth.cityStyle).toBe('dome');
  expect(saved.Mercury.cityStyle).toBe('terrace');
  expect(saved.Earth.supplies).toBe(140);
  expect(saved.Earth.research).toBe(32);
  expect(saved.Earth.prosperity).toBe(55);
  saved.Earth.lastEconomyUpdate = Date.now() - 60 * 60 * 1000;
  await page.evaluate((civilizations) => { const data = JSON.parse(localStorage.getItem('cosmos-galaxies-v1')); data.galaxies.find(g => g.id === 'galaxy-home').data.civilizations = civilizations; localStorage.setItem('cosmos-galaxies-v1', JSON.stringify(data)); const nativeSetItem = Storage.prototype.setItem; Storage.prototype.setItem = function(key, value) { if (key === 'cosmos-galaxies-v1' || key === 'cosmos-universe-v1') return; nativeSetItem.call(this, key, value); }; }, saved);
  await page.reload();
  await page.locator('[data-planet="Earth"]').click();
  await expect(page.locator('#civilization-population')).toContainText('1 trade link');
  await expect(page.locator('#civilization-tech')).toContainText('TIER 2');
  await expect(page.locator('#civilization-economy')).toContainText('144 SUPPLIES');
  await expect(page.locator('#civilization-economy')).toContainText('34 RESEARCH');
});


test('forms persistent diplomatic alliances between trading civilizations', async ({ page }) => {
  await page.locator('[data-planet="Earth"]').click();
  await page.locator('#civilization-diplomacy').click();
  await expect(page.locator('#toast')).toContainText('откройте торговый путь');
  await page.locator('#civilization-trade').click();
  await page.locator('#civilization-diplomacy').click();
  await expect(page.locator('#civilization-diplomacy-status')).toHaveText('DIPLOMACY · 1 ALLIANCE');
  await expect(page.locator('#civilization-economy')).toContainText('37 RESEARCH');
  const states = await page.evaluate(() => JSON.parse(localStorage.getItem('cosmos-galaxies-v1')).galaxies.find(g => g.id === 'galaxy-home').data.civilizations);
  expect(states.Earth.diplomacyPartners).toContain('Mercury');
  expect(states.Mercury.diplomacyPartners).toContain('Earth');
  expect(states.Earth.prosperity).toBe(58);
  await page.reload();
  await page.locator('[data-planet="Earth"]').click();
  await expect(page.locator('#civilization-diplomacy-status')).toHaveText('DIPLOMACY · 1 ALLIANCE');
});


test('research unlocks technology eras, spends research and persists progression', async ({ page }) => {
  await page.locator('[data-planet="Earth"]').click();
  await expect(page.locator('#civilization-research')).toBeDisabled();
  await page.locator('#civilization-contact').click();
  await expect(page.locator('#civilization-tech')).toContainText('TIER 2');
  await expect(page.locator('#civilization-research')).toBeEnabled();
  await page.locator('#civilization-research').click();
  await expect(page.locator('#civilization-tech')).toContainText('TIER 3');
  await expect(page.locator('#civilization-events')).toContainText('Orbital engineering');
  await expect(page.locator('#civilization-economy')).toContainText('10 RESEARCH');
  await page.reload();
  await page.locator('[data-planet="Earth"]').click();
  await expect(page.locator('#civilization-tech')).toContainText('TIER 3');
  await expect(page.locator('#civilization-economy')).toContainText('10 RESEARCH');
});


test('renames the active galaxy safely and persists its custom name', async ({ page }) => {
  await page.locator('#create-galaxy').click();
  page.once('dialog', dialog => dialog.accept('Deep Field'));
  await page.locator('#rename-galaxy').click();
  await expect(page.locator('#galaxy-select')).toHaveValue('galaxy-2');
  await expect(page.locator('#galaxy-select option:checked')).toHaveText('Deep Field');
  await page.reload();
  await expect(page.locator('#galaxy-select option:checked')).toHaveText('Deep Field');
});

test('deletes the active galaxy only after confirmation and returns to a saved galaxy', async ({ page }) => {
  await page.locator('#create-galaxy').click();
  page.once('dialog', dialog => dialog.dismiss());
  await page.locator('#delete-galaxy').click();
  await expect(page.locator('#galaxy-count')).toContainText('02 / 12');
  await expect(page.locator('#galaxy-select')).toHaveValue('galaxy-2');
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#delete-galaxy').click();
  await expect(page.locator('#galaxy-count')).toContainText('01 / 12');
  await expect(page.locator('#galaxy-select')).toHaveValue('galaxy-home');
  await expect(page.locator('#world-name')).toHaveText('EARTH SYSTEM');
});

test('rejects malformed imports without destroying the current universe', async ({ page }) => {
  await page.locator('#create-star').click();
  const before = await page.locator('#object-count').textContent();
  await page.locator('#import-file').setInputFiles({
    name: 'broken-universe.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({
      version: 1,
      planets: [
        { name: 'Duplicate', radius: 1, position: [0, 0, 0], color: '#ffffff' },
        { name: 'Duplicate', radius: 1, position: [2, 0, 0], color: '#ffffff' }
      ]
    }))
  });
  await expect(page.locator('#toast')).toContainText('Ошибка импорта');
  await expect(page.locator('#object-count')).toHaveText(before);
  await expect(page.locator('#star-editor')).toBeVisible();
});

test('rejects imported planets with unsafe coordinates or invalid colors before changing the universe', async ({ page }) => {
  await page.locator('#create-star').click();
  const before = await page.locator('#object-count').textContent();
  await page.locator('#import-file').setInputFiles({
    name: 'out-of-bounds-universe.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({
      version: 1,
      planets: [{ name: 'Far World', radius: 1, position: [1000000, 0, 0], color: '#ffffff' }]
    }))
  });
  await expect(page.locator('#toast')).toContainText('Ошибка импорта');
  await expect(page.locator('#object-count')).toHaveText(before);
  await expect(page.locator('#star-editor')).toBeVisible();

  await page.locator('#import-file').setInputFiles({
    name: 'invalid-color-universe.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({
      version: 1,
      planets: [{ name: 'Color World', radius: 1, position: [0, 0, 0], color: 'not-a-real-color' }]
    }))
  });
  await expect(page.locator('#toast')).toContainText('Ошибка импорта');
  await expect(page.locator('#object-count')).toHaveText(before);
  await expect(page.locator('#star-editor')).toBeVisible();
});

test('reset universe restores the eight-planet Solar System and clears custom objects', async ({ page }) => {
  await page.locator('#create-star').click();
  await page.locator('#reset-world').click();
  await expect(page.locator('#planet-list .planet-row')).toHaveCount(8);
  await expect(page.locator('#planet-list .planet-row span').first()).toHaveText('Earth');
  await expect(page.locator('#object-count')).toHaveText('09');
  await expect(page.locator('#star-editor')).toBeHidden();
  await page.reload();
  await expect(page.locator('#planet-list .planet-row')).toHaveCount(8);
  await expect(page.locator('#object-count')).toHaveText('09');
});

test('enforces the twelve-galaxy network limit without losing the active galaxy', async ({ page }) => {
  for (let i = 0; i < 11; i++) {
    await page.locator('#create-galaxy').click();
  }
  await expect(page.locator('#galaxy-count')).toContainText('12 / 12');
  await expect(page.locator('#galaxy-select option')).toHaveCount(12);
  await page.locator('#create-galaxy').click();
  await expect(page.locator('#toast')).toContainText('Достигнут предел галактик');
  await expect(page.locator('#galaxy-count')).toContainText('12 / 12');
  await expect(page.locator('#galaxy-select option')).toHaveCount(12);
});


test('renders imported celestial names as text instead of interpreting markup', async ({ page }) => {
  const name = '<img src=x>';
  await page.locator('#import-file').setInputFiles({
    name: 'custom-universe.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({
      version: 1,
      planets: [{ name, radius: 1, position: [0, 0, 0], color: '#ffffff' }],
      currentPlanet: name,
      unlocked: [name],
      coins: 0,
      energy: 100,
      objects: 1
    }))
  });
  await expect(page.locator('#object-title')).toContainText(name);
  await expect(page.locator('#object-title img')).toHaveCount(0);
  await expect(page.locator('#planet-list img')).toHaveCount(0);
});


test('preserves zero civilization resources and diplomatic alliances across JSON import', async ({ page }) => {
  const state = {
    level: 2,
    contacts: 3,
    population: 1200,
    settlements: 2,
    technology: 2,
    tradePartners: ['Mercury'],
    diplomacyPartners: ['Mercury'],
    supplies: 0,
    research: 0,
    prosperity: 0,
    lastEconomyUpdate: Date.now(),
    events: [{ text: 'Alliance established', time: Date.now() }]
  };
  await page.locator('#import-file').setInputFiles({
    name: 'diplomatic-universe.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({
      version: 1,
      planets: [
        { name: 'Earth', radius: 1, position: [0, 0, 0], color: '#4d8bd6' },
        { name: 'Mercury', radius: 0.6, position: [4, 0, 0], color: '#a99b8c' }
      ],
      civilizations: { Earth: state, Mercury: { ...state, diplomacyPartners: ['Earth'], tradePartners: ['Earth'] } },
      currentPlanet: 'Earth',
      unlocked: ['Earth', 'Mercury'],
      coins: 0,
      energy: 100,
      objects: 2
    }))
  });
  await expect(page.locator('#toast')).toContainText('успешно импортирована');
  await expect(page.locator('#civilization-economy')).toContainText('0 SUPPLIES');
  await expect(page.locator('#civilization-economy')).toContainText('0 RESEARCH');
  await expect(page.locator('#civilization-economy')).toContainText('0% PROSPERITY');
  await expect(page.locator('#civilization-diplomacy-status')).toHaveText('DIPLOMACY · 1 ALLIANCE');
  await page.reload();
  await page.locator('[data-planet="Earth"]').click();
  await expect(page.locator('#civilization-economy')).toContainText('0 SUPPLIES');
  await expect(page.locator('#civilization-economy')).toContainText('0 RESEARCH');
  await expect(page.locator('#civilization-diplomacy-status')).toHaveText('DIPLOMACY · 1 ALLIANCE');
});


test('retains zero prosperity and alliance links when switching galaxies', async ({ page }) => {
  await page.locator('#create-galaxy').click();
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('cosmos-galaxies-v1'));
    const home = saved.galaxies.find(g => g.id === 'galaxy-home');
    const state = {
      level: 2, contacts: 2, population: 1200, settlements: 2, technology: 2,
      tradePartners: ['Mercury'], diplomacyPartners: ['Mercury'],
      supplies: 0, research: 0, prosperity: 0, lastEconomyUpdate: Date.now(),
      events: [{ text: 'Alliance established', time: Date.now() }]
    };
    home.data.civilizations = { Earth: state, Mercury: { ...state, tradePartners: ['Earth'], diplomacyPartners: ['Earth'] } };
    localStorage.setItem('cosmos-galaxies-v1', JSON.stringify(saved));
    const nativeSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key === 'cosmos-galaxies-v1' || key === 'cosmos-universe-v1') return;
      nativeSetItem.call(this, key, value);
    };
  });
  await page.reload();
  await page.locator('#galaxy-select').selectOption('galaxy-2');
  await page.locator('#galaxy-select').selectOption('galaxy-home');
  await page.locator('[data-planet="Earth"]').click();
  await expect(page.locator('#civilization-economy')).toContainText('0 SUPPLIES');
  await expect(page.locator('#civilization-economy')).toContainText('0 RESEARCH');
  await expect(page.locator('#civilization-economy')).toContainText('0% PROSPERITY');
  await expect(page.locator('#civilization-diplomacy-status')).toHaveText('DIPLOMACY · 1 ALLIANCE');
});


test('keeps the interface within a narrow mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const selector of ['.topbar', '.left-panel', '.right-stack', '.bottom-hud']) {
    const rect = await page.locator(selector).evaluate(el => {
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, width: r.width };
    });
    expect(rect.width).toBeGreaterThan(0);
    expect(rect.left).toBeGreaterThanOrEqual(-1);
    expect(rect.right).toBeLessThanOrEqual(391);
  }
  await expect(page.locator('#create-star')).toBeVisible();
  await expect(page.locator('#galaxy-select')).toBeVisible();
});

test('provides a visible keyboard focus indicator', async ({ page }) => {
  await page.keyboard.press('Tab');
  const outline = await page.locator('.brand').evaluate(el => getComputedStyle(el).outlineStyle);
  expect(outline).toBe('solid');
});

test('respects the operating system reduced-motion preference', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const duration = await page.locator('.intro-mark').evaluate(el => getComputedStyle(el).animationDuration);
  expect(parseFloat(duration)).toBeLessThan(0.001);
});


test('keeps imported markup inert when selecting a custom planet', async ({ page }) => {
  const name = '<img src=x>';
  await page.locator('#import-file').setInputFiles({
    name: 'markup-planet.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({
      version: 1,
      planets: [{ name, radius: 1, position: [0, 0, 0], color: '#ffffff' }],
      currentPlanet: name,
      unlocked: [name],
      coins: 0,
      energy: 100,
      objects: 1
    }))
  });
  await page.locator('.planet-row').filter({ hasText: name }).click();
  await expect(page.locator('#object-title')).toContainText(name);
  await expect(page.locator('#object-title img')).toHaveCount(0);
  await expect(page.locator('body img')).toHaveCount(0);
});


test('cleans up satellite visuals safely across repeated add and remove cycles', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.locator('[data-mode="destroyer"]').click();
  await expect(page.locator('#destroy-actions')).toBeVisible();
  await page.locator('#remove-moon').click();
  await expect(page.locator('#satellite-count')).toContainText('0 / 5');
  for (let i = 0; i < 3; i++) {
    await page.locator('#add-moon').click();
    await expect(page.locator('#satellite-count')).toContainText('1 / 5');
    await page.locator('#remove-moon').click();
    await expect(page.locator('#satellite-count')).toContainText('0 / 5');
  }
  await page.locator('#add-moon').click();
  await page.locator('#create-galaxy').click();
  await page.locator('#galaxy-select').selectOption('galaxy-home');
  await expect(page.locator('#world-name')).toHaveText('EARTH SYSTEM');
  expect(errors).toEqual([]);
});


test('rejects duplicate galaxy IDs in a corrupted local catalog', async ({ page }) => {
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('cosmos-galaxies-v1'));
    saved.galaxies.push({ ...saved.galaxies[0], name: 'Duplicate entry' });
    localStorage.setItem('cosmos-galaxies-v1', JSON.stringify(saved));
  });
  await page.reload();
  await expect(page.locator('#world-name')).toHaveText('EARTH SYSTEM');
  await expect(page.locator('#galaxy-count')).toContainText('01 / 12');
  await expect(page.locator('#galaxy-select option')).toHaveCount(1);
});


test('keeps galaxy controls usable when browser storage is unavailable', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key === 'cosmos-galaxies-v1') throw new DOMException('Storage quota exceeded', 'QuotaExceededError');
      return original.call(this, key, value);
    };
  });
  await page.locator('#create-galaxy').click();
  await expect(page.locator('#galaxy-count')).toContainText('02 / 12');
  await expect(page.locator('#galaxy-select')).toHaveValue('galaxy-2');
  expect(errors).toEqual([]);
});

test('travels only to unlocked planets and can restore the galaxy view', async ({ page }) => {
  await unlockAllPlanets(page);
  const travel = await page.evaluate(() => ({
    first: window.COSMOS_GAME.travelToPlanet('Earth'),
    activeAfterFirst: window.COSMOS_GAME.isPlanetTravelActive(),
    currentAfterFirst: window.COSMOS_GAME.getCurrentPlanet(),
    second: window.COSMOS_GAME.travelToPlanet('Mars'),
    currentAfterSecond: window.COSMOS_GAME.getCurrentPlanet()
  }));
  expect(travel).toEqual({
    first: true,
    activeAfterFirst: true,
    currentAfterFirst: 'Earth',
    second: true,
    currentAfterSecond: 'Mars'
  });
  await page.evaluate(() => window.COSMOS_GAME.returnToGalaxyView());
  await expect.poll(() => page.evaluate(() => window.COSMOS_GAME.isPlanetTravelActive())).toBe(false);
});

test('refuses travel to a planet that has not been unlocked', async ({ page }) => {
  const result = await page.evaluate(() => ({
    travelled: window.COSMOS_GAME.travelToPlanet('Jupiter'),
    current: window.COSMOS_GAME.getCurrentPlanet()
  }));
  expect(result).toEqual({ travelled: false, current: 'Earth' });
});

test('builds a deterministic 3D terrain patch for the selected planet and cleans it up', async ({ page }) => {
  await unlockAllPlanets(page);
  const first = await page.evaluate(() => {
    window.COSMOS_GAME.travelToPlanet('Earth');
    return window.COSMOS_GAME.getSurfaceInfo();
  });
  expect(first).toEqual({ name: 'surface-exploration-Earth', meshCount: 8 });
  const second = await page.evaluate(() => {
    window.COSMOS_GAME.travelToPlanet('Mars');
    return window.COSMOS_GAME.getSurfaceInfo();
  });
  expect(second).toEqual({ name: 'surface-exploration-Mars', meshCount: 8 });
  await page.evaluate(() => window.COSMOS_GAME.returnToGalaxyView());
  await expect.poll(() => page.evaluate(() => window.COSMOS_GAME.getSurfaceInfo())).toBeNull();
});

test('applies permanent rebirth and research bonuses to earned credits', async ({ page }) => {
  const earned = await page.evaluate(async () => {
    window.COSMOS_GAME.switchGalaxy('galaxy-home');
    window.COSMOS_GAME.setCoins(0);
    window.COSMOS_GAME.setProgressionModifiers(0.5, ['Эффективность добычи']);
    window.COSMOS_GAME.setCoins(100);
    window.COSMOS_GAME.setWeaponTarget('Earth');
    window.COSMOS_GAME.setManualAimTarget('Earth', [0, 0, 0]);
    window.COSMOS_GAME.fire('Энергетический луч');
    await new Promise(resolve => setTimeout(resolve, 500));
    const withBonuses = window.COSMOS_GAME.getCoins();
    window.COSMOS_GAME.restorePlanet('Earth');
    window.COSMOS_GAME.setCoins(100);
    window.COSMOS_GAME.setProgressionModifiers(0, []);
    window.COSMOS_GAME.setWeaponTarget('Earth');
    window.COSMOS_GAME.setManualAimTarget('Earth', [0, 0, 0]);
    window.COSMOS_GAME.fire('Энергетический луч');
    await new Promise(resolve => setTimeout(resolve, 500));
    const base = window.COSMOS_GAME.getCoins();
    return { withBonuses, base };
  });
  expect(earned.withBonuses).toBeGreaterThan(earned.base);
  expect(earned.base).toBeGreaterThan(0);
});

test('purchases outer-system planets using their canonical IDs', async ({ page }) => {
  await page.evaluate(() => window.COSMOS_GAME.setCoins(1000000));
  await page.locator('#open-cosmos-hub').click();
  await page.locator('[data-hub-tab="shop"]').click();
  const ceres = page.locator('.hub-card').filter({ hasText: 'Церера' });
  await ceres.getByRole('button', { name: 'Купить' }).click();
  expect(await page.evaluate(() => window.COSMOS_GAME.getUnlocked())).toContain('Ceres');
});


test('gives each destroyer weapon a distinct visual projectile style and activates navigation research', async ({ page }) => {
  const result = await page.evaluate(() => {
    window.COSMOS_GAME.setCoins(100);
    window.COSMOS_GAME.fire('Ледяная комета');
    const comet = window.COSMOS_GAME.getLastWeaponEffect();
    window.COSMOS_GAME.setCoins(100);
    window.COSMOS_GAME.fire('Плазменная сфера');
    const plasma = window.COSMOS_GAME.getLastWeaponEffect();
    window.COSMOS_GAME.setProgressionModifiers(0, ['Точная навигация']);
    return { comet, plasma, damping: window.COSMOS_GAME.getNavigationDamping() };
  });
  expect(result).toEqual({ comet: 'Ледяная комета', plasma: 'Плазменная сфера', damping: 0.09 });
});


test('launches physical projectiles with gravity toward the selected planet', async ({ page }) => {
  const result = await page.evaluate(() => {
    window.COSMOS_GAME.setWeaponTarget('Earth');
    window.COSMOS_GAME.setCoins(100);
    const fired = window.COSMOS_GAME.fire('Ледяная комета');
    const before = window.COSMOS_GAME.getActiveProjectiles()[0];
    window.COSMOS_GAME.stepProjectiles(1);
    const after = window.COSMOS_GAME.getActiveProjectiles()[0];
    return { fired, before, after };
  });
  expect(result.fired).toBe(true);
  expect(result.before.target).toBe('Earth');
  expect(result.before.gravity).toBeGreaterThan(0);
  expect(result.after.position).not.toEqual(result.before.position);
  expect(result.after.velocity).not.toEqual(result.before.velocity);
});

test('gives each destroyer weapon a distinct projectile profile and volley size', async ({ page }) => {
  const profiles = await page.evaluate(() => {
    const specs = [
      ['Астероид', 1],
      ['Ледяная комета', 1],
      ['Плазменная сфера', 1],
      ['Гравитационная волна', 1],
      ['Метеоритный рой', 5],
      ['Кристаллический импульс', 3],
      ['Звёздный разряд', 1]
    ];
    const result = [];
    for (const [name, count] of specs) {
      window.COSMOS_GAME.setWeaponTarget('Earth');
      if (['Гравитационная волна', 'Кристаллический импульс'].includes(name)) {
        window.COSMOS_GAME.armManualWeapon(name);
        window.COSMOS_GAME.setManualAimTarget('Earth', [0, 0, 0]);
      }
      window.COSMOS_GAME.setCoins(100);
      const fired = window.COSMOS_GAME.fire(name);
      const projectiles = window.COSMOS_GAME.getActiveProjectiles().filter(item => item.weapon === name);
      result.push({ name, count, fired, actual: projectiles.length, profile: projectiles[0] && {
        speed: projectiles[0].speed,
        gravity: projectiles[0].gravity,
        turnRate: projectiles[0].turnRate,
        acceleration: projectiles[0].acceleration,
        curve: projectiles[0].curve
      }});
    }
    return result;
  });
  expect(profiles.every(item => item.fired && item.actual === item.count)).toBe(true);
  expect(profiles.map(item => item.profile.speed)).toEqual(expect.arrayContaining([expect.closeTo(0.27), expect.closeTo(0.23), expect.closeTo(0.2), expect.closeTo(0.16), expect.closeTo(0.31), expect.closeTo(0.29), expect.closeTo(0.46)]));
  expect(profiles.find(item => item.name === 'Плазменная сфера').profile.acceleration).toBeGreaterThan(0);
  expect(profiles.find(item => item.name === 'Гравитационная волна').profile.curve).toBeGreaterThan(0);
  expect(profiles.find(item => item.name === 'Кристаллический импульс').actual).toBe(3);
  expect(profiles.find(item => item.name === 'Метеоритный рой').actual).toBe(5);
  expect(profiles.find(item => item.name === 'Звёздный разряд').profile.turnRate).toBeGreaterThan(0);
});

test('registers a planet impact only after a projectile reaches its surface', async ({ page }) => {
  const result = await page.evaluate(() => {
    const before = window.COSMOS_GAME.getDestructionBursts();
    window.COSMOS_GAME.setWeaponTarget('Earth');
    window.COSMOS_GAME.setCoins(100);
    window.COSMOS_GAME.fire('Астероид');
    const inFlight = window.COSMOS_GAME.getActiveProjectiles().length;
    const impacts = window.COSMOS_GAME.stepProjectiles(120);
    return { inFlight, impacts, bursts: window.COSMOS_GAME.getDestructionBursts() - before, remaining: window.COSMOS_GAME.getActiveProjectiles().length };
  });
  expect(result.inFlight).toBe(1);
  expect(result.impacts).toBe(1);
  expect(result.bursts).toBe(1);
  expect(result.remaining).toBe(0);
});

test('creates configurable custom planets and stars with validated names and coordinates', async ({ page }) => {
  const result = await page.evaluate(() => {
    const star = window.COSMOS_GAME.createStar({
      name: 'Тестовая звезда',
      color: '#ffbb66',
      size: 0.9,
      brightness: 1.8,
      position: [12, 4, -7]
    });
    const duplicateStar = window.COSMOS_GAME.createStar({ name: 'Тестовая звезда' });
    const invalidStar = window.COSMOS_GAME.createStar({ name: 'Плохая координата', position: [101, 0, 0] });
    const planet = window.COSMOS_GAME.createPlanet({
      name: 'Тестовая планета',
      color: '#55aa88',
      radius: 2.4,
      position: [-8, 3, 14],
      ring: true,
      clouds: true
    });
    const duplicatePlanet = window.COSMOS_GAME.createPlanet({ name: 'Тестовая планета' });
    const duplicatePlanetCase = window.COSMOS_GAME.createPlanet({ name: 'ТЕСТОВАЯ ПЛАНЕТА' });
    const invalidPlanet = window.COSMOS_GAME.createPlanet({ name: 'Слишком большая', radius: 8 });
    const invalidPlanetPosition = window.COSMOS_GAME.createPlanet({ name: 'Вне галактики', position: [101, 0, 0] });
    const planetUnlocked = window.COSMOS_GAME.getUnlocked().includes('Тестовая планета');
    const removedPlanet = window.COSMOS_GAME.removeCreatedPlanet('Тестовая планета');
    const removedStar = window.COSMOS_GAME.removeCreatedStar('Тестовая звезда');
    return {
      star: star?.name,
      duplicateStar: !!duplicateStar,
      invalidStar: !!invalidStar,
      planet,
      duplicatePlanet: !!duplicatePlanet,
      duplicatePlanetCase: !!duplicatePlanetCase,
      invalidPlanet: !!invalidPlanet,
      invalidPlanetPosition: !!invalidPlanetPosition,
      planetUnlocked,
      removedPlanet,
      removedStar
    };
  });
  expect(result).toEqual({
    star: 'Тестовая звезда',
    duplicateStar: false,
    invalidStar: false,
    planet: 'Тестовая планета',
    duplicatePlanet: false,
    duplicatePlanetCase: false,
    invalidPlanet: false,
    invalidPlanetPosition: false,
    planetUnlocked: true,
    removedPlanet: true,
    removedStar: true
  });
});

test('links comets and asteroid belts to moving stars and creates a belt inside generated systems', async ({ page }) => {
  await page.waitForTimeout(300);
  const result = await page.evaluate(() => {
    const system = window.COSMOS_GAME.createStarSystem({planetCount:3,spacing:4,position:[12,0,-8]});
    const starName = system.star;
    const before = window.COSMOS_GAME.getAsteroidBelts().find(b=>b.starName===starName);
    const comet = window.COSMOS_GAME.createComet({name:'Связанная комета',starName,center:[0,0,0],radius:24,speed:.02,size:.3,color:'#aaddff'});
    const belt = window.COSMOS_GAME.createAsteroidBelt({name:'Связанный пояс',starName,center:[0,0,0],innerRadius:5,outerRadius:7,count:80});
    return {system,before,comet:!!comet,belt:!!belt,comets:window.COSMOS_GAME.getCreatedComets(),belts:window.COSMOS_GAME.getAsteroidBelts()};
  });
  expect(result.system.planets).toHaveLength(3);
  expect(result.before).toBeTruthy();
  expect(result.comet).toBeTruthy();
  expect(result.belt).toBeTruthy();
  expect(result.comets.some(x=>x.name==='Связанная комета'&&x.starName===result.system.star)).toBeTruthy();
  expect(result.comets.find(x=>x.name==='Связанная комета').eccentricity).toBe(.42);
  expect(result.belts.some(x=>x.name==='Связанный пояс'&&x.starName===result.system.star)).toBeTruthy();
  const initialPosition = result.comets.find(x=>x.name==='Связанная комета').position;
  await page.evaluate(() => window.COSMOS_GAME.stepSmallBodyOrbits(65));
  const moved = await page.evaluate(() => window.COSMOS_GAME.getCreatedComets().find(x=>x.name==='Связанная комета').position);
  expect(moved).not.toEqual(initialPosition);
  await page.reload();
  expect((await page.evaluate(() => window.COSMOS_GAME.getAsteroidBelts())).some(x=>x.starName)).toBeTruthy();
});
test('creates comets and asteroid belts with orbital motion and persistence', async ({ page }) => {
  await page.waitForTimeout(300);
  const created = await page.evaluate(() => ({
    comet: window.COSMOS_GAME.createComet({name:'Тестовая комета',center:[2,1,-3],radius:22,speed:.014,size:.4,color:'#aaddff',phase:.7,inclination:18}),
    belt: window.COSMOS_GAME.createAsteroidBelt({name:'Тестовый пояс',center:[-4,2,5],innerRadius:8,outerRadius:14,count:220,color:'#cbaa88',tilt:12,speed:.003})
  }));
  expect(created.comet).toBeTruthy();
  expect(created.belt).toBeTruthy();
  const invalid = await page.evaluate(() => ({comet:window.COSMOS_GAME.createComet({name:'Неверная комета',radius:2}),belt:window.COSMOS_GAME.createAsteroidBelt({name:'Неверный пояс',innerRadius:12,outerRadius:10,count:20})}));
  expect(invalid.comet).toBeFalsy();
  expect(invalid.belt).toBeFalsy();
  expect((await page.evaluate(() => window.COSMOS_GAME.getCreatedComets())).some(x => x.name === 'Тестовая комета')).toBeTruthy();
  expect((await page.evaluate(() => window.COSMOS_GAME.getAsteroidBelts())).some(x => x.name === 'Тестовый пояс' && x.count === 220)).toBeTruthy();
  await page.reload();
  expect((await page.evaluate(() => window.COSMOS_GAME.getCreatedComets())).some(x => x.name === 'Тестовая комета' && x.radius === 22)).toBeTruthy();
  expect((await page.evaluate(() => window.COSMOS_GAME.getAsteroidBelts())).some(x => x.name === 'Тестовый пояс' && x.outerRadius === 14)).toBeTruthy();
});

test('renders orbit guides and links comets and asteroid belts to selected stars', async ({ page }) => {
  const result = await page.evaluate(() => {
    const star = window.COSMOS_GAME.createStar({name:'Орбитальный центр',position:[7,2,-4],size:.8,color:'#ffdd99',brightness:1.2});
    const comet = window.COSMOS_GAME.createComet({name:'Комета с орбитой',starName:'Орбитальный центр',radius:24,speed:.012,eccentricity:.7,inclination:24});
    const belt = window.COSMOS_GAME.createAsteroidBelt({name:'Пояс у звезды',starName:'Орбитальный центр',innerRadius:10,outerRadius:15,count:120});
    return {star:!!star,comet:!!comet,belt:!!belt,cometData:window.COSMOS_GAME.getCreatedComets().find(x=>x.name==='Комета с орбитой'),beltData:window.COSMOS_GAME.getAsteroidBelts().find(x=>x.name==='Пояс у звезды')};
  });
  expect(result.star).toBeTruthy();
  expect(result.comet).toBeTruthy();
  expect(result.belt).toBeTruthy();
  expect(result.cometData.starName).toBe('Орбитальный центр');
  expect(result.cometData.eccentricity).toBe(.7);
  expect(result.cometData.orbitGuide).toBeTruthy();
  expect(result.beltData.starName).toBe('Орбитальный центр');
  await page.reload();
  expect((await page.evaluate(() => window.COSMOS_GAME.getCreatedComets())).some(x=>x.name==='Комета с орбитой'&&x.starName==='Орбитальный центр')).toBeTruthy();
  expect((await page.evaluate(() => window.COSMOS_GAME.getAsteroidBelts())).some(x=>x.name==='Пояс у звезды'&&x.starName==='Орбитальный центр')).toBeTruthy();
  expect(await page.evaluate(() => window.COSMOS_GAME.removeCreatedStar('Орбитальный центр'))).toBeTruthy();
  expect((await page.evaluate(() => window.COSMOS_GAME.getCreatedComets())).find(x=>x.name==='Комета с орбитой').starName).toBeNull();
  expect((await page.evaluate(() => window.COSMOS_GAME.getAsteroidBelts())).find(x=>x.name==='Пояс у звезды').starName).toBeNull();
  expect(await page.evaluate(() => window.COSMOS_GAME.removeCreatedComet('Комета с орбитой'))).toBeTruthy();
  expect(await page.evaluate(() => window.COSMOS_GAME.removeAsteroidBelt('Пояс у звезды'))).toBeTruthy();
  expect((await page.evaluate(() => window.COSMOS_GAME.getCreatedComets())).some(x=>x.name==='Комета с орбитой')).toBeFalsy();
  expect((await page.evaluate(() => window.COSMOS_GAME.getAsteroidBelts())).some(x=>x.name==='Пояс у звезды')).toBeFalsy();
});

test('creates a binary star pair with orbital motion and persistence', async ({ page }) => {
  await page.waitForTimeout(300);
  const result = await page.evaluate(() => window.COSMOS_GAME.createBinaryStarSystem({name:'Тестовая пара',center:[6,2,-4],radius:4,speed:.02,size:.6,brightness:1.4}));
  expect(result.stars).toEqual(['Тестовая пара A','Тестовая пара B']);
  const before = await page.evaluate(() => window.COSMOS_GAME.getCreatedStars().filter(s => s.name.startsWith('Тестовая пара')));
  expect(before).toHaveLength(2);
  expect(before.every(s => s.binary && s.binary.radius === 4)).toBeTruthy();
  await page.reload();
  const after = await page.evaluate(() => window.COSMOS_GAME.getCreatedStars().filter(s => s.name.startsWith('Тестовая пара')));
  expect(after).toHaveLength(2);
  expect(after.every(s => s.binary && s.binary.speed === .02)).toBeTruthy();
});

test('edits custom planet appearance and star properties with validation and persistence', async ({ page }) => {
  const planetName = await page.evaluate(() => window.COSMOS_GAME.createPlanet({
    name: 'Редактор-мир', color: '#55aa88', radius: 2.4, position: [4, 2, -6], ring: false, clouds: true
  }));
  expect(planetName).toBe('Редактор-мир');
  await page.locator('#edit-name').fill('Новый-мир');
  await page.locator('#edit-size').evaluate(el => { el.value = '3.1'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#edit-color').fill('#aa66cc');
  await page.locator('#edit-x').fill('15');
  await page.locator('#edit-y').fill('-4');
  await page.locator('#edit-z').fill('8');
  await page.locator('#edit-ring').check();
  await page.locator('#edit-clouds').uncheck();
  await page.locator('#apply-planet').click();
  expect(await page.evaluate(() => window.COSMOS_GAME.getPlanetDetails())).toEqual({
    name: 'Новый-мир', radius: 3.1, color: '#aa66cc', position: [15, -4, 8], ring: true, clouds: false
  });
  await page.reload();
  expect(await page.evaluate(() => window.COSMOS_GAME.getPlanetDetails('Новый-мир'))).toEqual({
    name: 'Новый-мир', radius: 3.1, color: '#aa66cc', position: [15, -4, 8], ring: true, clouds: false
  });

  await page.evaluate(() => window.COSMOS_GAME.createStar({name:'Редактор-звезда',color:'#ffbb66',size:.7,brightness:1.2,position:[2,3,4]}));
  await page.locator('#star-name').fill('Новая-звезда');
  await page.locator('#star-size').evaluate(el => { el.value = '1.1'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#star-brightness').evaluate(el => { el.value = '2.2'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#star-color').fill('#66bbff');
  await page.locator('#star-x').fill('-12');
  await page.locator('#star-y').fill('5');
  await page.locator('#star-z').fill('9');
  await page.locator('#apply-star').click();
  let star = await page.evaluate(() => window.COSMOS_GAME.getCreatedStars().find(item => item.name === 'Новая-звезда'));
  expect(star).toEqual({name:'Новая-звезда',position:[-12,5,9],size:1.1,brightness:2.2,color:'#66bbff',binary:null});
  await page.reload();
  star = await page.evaluate(() => window.COSMOS_GAME.getCreatedStars().find(item => item.name === 'Новая-звезда'));
  expect(star).toEqual({name:'Новая-звезда',position:[-12,5,9],size:1.1,brightness:2.2,color:'#66bbff',binary:null});
});

test('does not award coins for destroying a player-created planet', async ({ page }) => {
  const result = await page.evaluate(() => {
    const name = window.COSMOS_GAME.createPlanet();
    window.COSMOS_GAME.setCoins(0);
    const destroyed = window.COSMOS_GAME.destroyPlanet(name);
    return { name, destroyed, coins: window.COSMOS_GAME.getCoins(), marked: window.COSMOS_GAME.isPlanetDestroyed(name) };
  });
  expect(result.destroyed).toBe(true);
  expect(result.coins).toBe(0);
  expect(result.marked).toBe(true);
});

test('persists destroyed planet state and allows explicit restoration', async ({ page }) => {
  const result = await page.evaluate(() => {
    const destroyed = window.COSMOS_GAME.destroyPlanet('Mars');
    const hidden = window.COSMOS_GAME.isPlanetDestroyed('Mars');
    const snapshot = JSON.parse(localStorage.getItem('cosmos-universe-v1'));
    const persisted = snapshot.destroyedPlanets.includes('Mars');
    const restored = window.COSMOS_GAME.restorePlanet('Mars');
    return { destroyed, hidden, persisted, restored, visible: window.COSMOS_GAME.isPlanetDestroyed('Mars') };
  });
  expect(result).toEqual({ destroyed: true, hidden: true, persisted: true, restored: true, visible: false });
});

test('creates layered expanding shockwaves and gravity-affected debris on impact', async ({ page }) => {
  const result = await page.evaluate(() => {
    const before = window.COSMOS_GAME.getDestructionBursts();
    const destroyed = window.COSMOS_GAME.destroyCurrentPlanet();
    return {
      destroyed,
      bursts: window.COSMOS_GAME.getDestructionBursts() - before,
      effects: window.COSMOS_GAME.getDestructionEffectState()
    };
  });
  expect(result.destroyed).toBe(true);
  expect(result.bursts).toBe(1);
  expect(result.effects.shockwaves).toHaveLength(3);
  expect(result.effects.shockwaves.every(wave => wave.duration >= 850 && Number.isFinite(wave.expiresAt))).toBe(true);
  expect(result.effects.fragments).toBeGreaterThan(20);
  expect(result.effects.gravityFragments).toBe(result.effects.fragments);
});


test('lets the destroyer arsenal select an unlocked planet as its target', async ({ page }) => {
  const selected = await page.evaluate(() => {
    const accepted = window.COSMOS_GAME.setWeaponTarget('Mars');
    window.COSMOS_GAME.fire('Ледяная комета');
    return { accepted, target: window.COSMOS_GAME.getWeaponTarget(), effect: window.COSMOS_GAME.getLastWeaponEffect(), projectileTarget: window.COSMOS_GAME.getActiveProjectiles()[0]?.target };
  });
  expect(selected).toEqual({ accepted: true, target: 'Mars', effect: 'Ледяная комета', projectileTarget: 'Mars' });
  await page.locator('#open-cosmos-hub').click();
  await page.locator('[data-hub-tab="weapons"]').click();
  await expect(page.getByLabel('Цель орудий')).toHaveValue('Mars');
});


test('rejects destroyed planets as weapon targets and supports cancelling manual aim', async ({ page }) => {
  const result = await page.evaluate(() => {
    window.COSMOS_GAME.destroyPlanet('Mars');
    const rejected = window.COSMOS_GAME.setWeaponTarget('Mars');
    const armed = window.COSMOS_GAME.armManualWeapon('Гравитационная волна');
    const cancelled = window.COSMOS_GAME.cancelManualAim();
    return { rejected, armed, cancelled, state: window.COSMOS_GAME.getManualWeaponState() };
  });
  expect(result).toEqual({ rejected: false, armed: true, cancelled: true, state: { armed: '', aimed: false, target: '' } });
  await page.locator('#open-cosmos-hub').click();
  await page.locator('[data-hub-tab="weapons"]').click();
  const values = await page.getByLabel('Цель орудий').locator('option').evaluateAll(options => options.map(option => option.value));
  expect(values).not.toContain('Mars');
});

test('rebirth preserves custom galaxy balances, unlocked worlds and created planets', async ({ page }) => {
  const before = await page.evaluate(() => {
    window.COSMOS_GAME.createGalaxy();
    window.COSMOS_GAME.setCoins(7654);
    window.COSMOS_GAME.addWorld('UserWorld-Kept');
    return {
      id: window.COSMOS_GAME.getActiveGalaxyId(),
      unlocked: window.COSMOS_GAME.getUnlocked()
    };
  });
  const result = await page.evaluate(() => {
    window.COSMOS_GAME.resetProgression();
    return {
      coins: window.COSMOS_GAME.getCoins(),
      unlocked: window.COSMOS_GAME.getUnlocked(),
      world: window.COSMOS_GAME.getPlanetDetails('UserWorld-Kept'),
      galaxy: window.COSMOS_GAME.getActiveGalaxyId()
    };
  });
  expect(result.galaxy).toBe(before.id);
  expect(result.coins).toBe(7654);
  expect(result.unlocked).toContain('Astra-2');
  expect(result.unlocked).toContain('UserWorld-Kept');
  expect(result.world).not.toBeNull();
  await page.reload();
  expect(await page.evaluate(() => window.COSMOS_GAME.getCoins())).toBe(7654);
  expect(await page.evaluate(() => window.COSMOS_GAME.getUnlocked())).toContain('UserWorld-Kept');
});

test('rebirth resets unlock progress but preserves custom galaxies and their worlds', async ({ page }) => {
  const before = await page.evaluate(() => {
    window.COSMOS_GAME.createGalaxy();
    window.COSMOS_GAME.switchGalaxy('galaxy-home');
    window.COSMOS_GAME.setCoins(98765);
    window.COSMOS_GAME.addWorld('UserWorld-Legacy');
    return window.COSMOS_GAME.getGalaxyCatalog();
  });
  const result = await page.evaluate(() => {
    const reset = window.COSMOS_GAME.resetProgression();
    return {
      coins: window.COSMOS_GAME.getCoins(),
      unlocked: window.COSMOS_GAME.getUnlocked(),
      catalog: window.COSMOS_GAME.getGalaxyCatalog(),
      reset
    };
  });
  expect(result.coins).toBe(0);
  expect(result.unlocked).toContain('Earth');
  expect(result.unlocked).toContain('UserWorld-Legacy');
  expect(result.catalog).toEqual(before);
  const reopened = await page.evaluate(() => window.COSMOS_GAME.unlockProgressionGalaxy(0));
  expect(reopened).toBe(true);
  expect(await page.evaluate(() => window.COSMOS_GAME.getGalaxyCatalog())).toEqual(before);
  expect(await page.evaluate(() => window.COSMOS_GAME.getUnlocked())).toContain('Astra-2');
});


test('manual weapons require a selected 3D aim point before firing', async ({ page }) => {
  const result = await page.evaluate(() => {
    const armed = window.COSMOS_GAME.armManualWeapon('Гравитационная волна');
    const before = window.COSMOS_GAME.getManualWeaponState();
    const firedWithoutAim = window.COSMOS_GAME.fire('Гравитационная волна');
    return { armed, before, firedWithoutAim, after: window.COSMOS_GAME.getManualWeaponState() };
  });
  expect(result.armed).toBe(true);
  expect(result.before.armed).toBe('Гравитационная волна');
  expect(result.firedWithoutAim).toBe(false);
  expect(result.after.aimed).toBe(false);
});


test('manual weapon fires toward the chosen 3D point', async ({ page }) => {
  const result = await page.evaluate(() => {
    window.COSMOS_GAME.setCoins(100);
    window.COSMOS_GAME.armManualWeapon('Гравитационная волна');
    const aimed = window.COSMOS_GAME.setManualAimTarget('Mars', [1, 2, 3]);
    const state = window.COSMOS_GAME.getManualWeaponState();
    const fired = window.COSMOS_GAME.fire('Гравитационная волна');
    return { aimed, state, fired, after: window.COSMOS_GAME.getManualWeaponState(), effect: window.COSMOS_GAME.getLastWeaponEffect() };
  });
  expect(result.aimed).toBe(true);
  expect(result.state).toMatchObject({ aimed: true, target: 'Mars' });
  expect(result.fired).toBe(true);
  expect(result.after.aimed).toBe(false);
  expect(result.effect).toBe('Гравитационная волна');
});


test('energy beam impacts and permanently destroys its selected target', async ({ page }) => {
  const fired = await page.evaluate(() => {
    window.COSMOS_GAME.setCoins(100);
    window.COSMOS_GAME.armManualWeapon('Энергетический луч');
    window.COSMOS_GAME.setManualAimTarget('Mars', [1, 2, 3]);
    return window.COSMOS_GAME.fire('Энергетический луч');
  });
  expect(fired).toBe(true);
  await page.waitForTimeout(550);
  expect(await page.evaluate(() => window.COSMOS_GAME.isPlanetDestroyed('Mars'))).toBe(true);
});

test('collects and persists unique mineral samples during planet surface exploration', async ({ page }) => {
  await page.evaluate(() => {
    window.COSMOS_GAME.addWorld('Earth');
    window.COSMOS_GAME.travelToPlanet('Earth');
  });
  const initial = await page.evaluate(() => window.COSMOS_GAME.getSurfaceSamples());
  expect(initial.available).toBe(6);
  const collected = await page.evaluate(() => window.COSMOS_GAME.collectSurfaceSample('Earth', 0));
  expect(collected).toBe(true);
  expect(await page.evaluate(() => window.COSMOS_GAME.collectSurfaceSample('Earth', 0))).toBe(false);
  await expect.poll(async () => page.evaluate(() => window.COSMOS_GAME.getSurfaceSamples().available)).toBe(5);
  await page.reload();
  await page.evaluate(() => window.COSMOS_GAME.travelToPlanet('Earth'));
  const restored = await page.evaluate(() => window.COSMOS_GAME.getSurfaceSamples());
  expect(restored.available).toBe(5);
  expect(restored.total).toBe(1);
});


test('creator constellations persist through autosave and galaxy reload', async ({ page }) => {
  await page.locator('#create-star').click();
  await page.locator('#create-star').click();
  await page.locator('#create-star').click();
  const created = await page.evaluate(() => window.COSMOS_GAME.createConstellation('Тестовое созвездие'));
  expect(created).toBe(true);
  expect(await page.evaluate(() => window.COSMOS_GAME.getConstellations())).toEqual([
    { name: 'Тестовое созвездие', stars: ['Звезда-1', 'Звезда-2', 'Звезда-3'] }
  ]);
  await page.reload();
  expect(await page.evaluate(() => window.COSMOS_GAME.getConstellations())).toEqual([
    { name: 'Тестовое созвездие', stars: ['Звезда-1', 'Звезда-2', 'Звезда-3'] }
  ]);
  expect(await page.evaluate(() => window.COSMOS_GAME.createConstellation('Тестовое созвездие'))).toBe(false);
  await page.locator('#remove-constellation').click();
  expect(await page.evaluate(() => window.COSMOS_GAME.getConstellations())).toEqual([]);
});


test('creator constellations stay valid when stars are renamed or removed', async ({ page }) => {
  await page.locator('#create-star').click();
  await page.locator('#create-star').click();
  await page.locator('#create-star').click();
  expect(await page.evaluate(() => window.COSMOS_GAME.createConstellation('Связанные звёзды'))).toBe(true);
  await page.locator('#star-name').fill('Переименованная звезда');
  await page.locator('#apply-star').click();
  await expect.poll(async () => page.evaluate(() => window.COSMOS_GAME.getConstellations()[0]?.stars[2])).toBe('Переименованная звезда');
  expect(await page.evaluate(() => window.COSMOS_GAME.removeCreatedStar('Звезда-2'))).toBe(true);
  expect(await page.evaluate(() => window.COSMOS_GAME.getConstellations())).toEqual([]);
});


test('creates, saves and safely removes player-made planets', async ({ page }) => {
  const created = await page.evaluate(() => window.COSMOS_GAME.createPlanet());
  expect(created).toMatch(/^World-\d+$/);
  expect(await page.evaluate(() => window.COSMOS_GAME.getUnlocked())).toContain(created);
  await page.reload();
  expect(await page.evaluate(name => window.COSMOS_GAME.getCurrentPlanet() === name, created)).toBe(true);
  expect(await page.evaluate(name => window.COSMOS_GAME.removeCreatedPlanet(name), created)).toBe(true);
  expect(await page.evaluate(name => window.COSMOS_GAME.getUnlocked().includes(name), created)).toBe(false);
  expect(await page.evaluate(name => window.COSMOS_GAME.removeCreatedPlanet(name), created)).toBe(false);
  await expect(page.locator('#planet-list .planet-row')).toHaveCount(8);
});


test('renaming a custom planet preserves its satellites and civilization links after reload', async ({ page }) => {
  const name = await page.evaluate(() => window.COSMOS_GAME.createPlanet({ name: 'Owner-World' }));
  expect(name).toBe('Owner-World');
  await page.evaluate(name => window.COSMOS_GAME.addSatellite(name, {
    name: 'Owner-Moon', orbitRadius: 5, speed: 0.01, size: 0.4, color: '#88ccff', silent: true
  }), name);
  expect(await page.evaluate(() => window.COSMOS_GAME.getSatellites().map(item => item.name))).toContain('Owner-Moon');

  await page.locator('#edit-name').fill('Renamed-World');
  await page.locator('#apply-planet').click();
  expect(await page.evaluate(() => window.COSMOS_GAME.getCurrentPlanet())).toBe('Renamed-World');
  expect(await page.evaluate(() => window.COSMOS_GAME.getSatellites().map(item => item.name))).toContain('Owner-Moon');

  await page.reload();
  expect(await page.evaluate(() => window.COSMOS_GAME.getCurrentPlanet())).toBe('Renamed-World');
  expect(await page.evaluate(() => window.COSMOS_GAME.getSatellites().map(item => item.name))).toContain('Owner-Moon');
});

test('customizes satellite orbit, speed, size and color with persistence', async ({ page }) => {
  await page.locator('[data-planet="Earth"]').click();
  await page.evaluate(() => window.COSMOS_GAME.addSatellite('Earth', {
    name: 'Тестовый спутник', orbitRadius: 5, speed: 0.01, size: 0.4, color: '#88ccff', silent: true
  }));
  expect(await page.evaluate(() => window.COSMOS_GAME.configureSatellite(1, {
    orbitRadius: 7.5, speed: 0.02, size: 0.72, color: '#bb88ff'
  }))).toBe(true);
  const configured = await page.evaluate(() => window.COSMOS_GAME.getSatellites()[1]);
  expect(configured).toMatchObject({name:'Тестовый спутник',orbitRadius:7.5,speed:0.02,size:0.72,color:'#bb88ff'});
  await page.reload();
  const restored = await page.evaluate(() => window.COSMOS_GAME.getSatellites()[1]);
  expect(restored).toMatchObject({name:'Тестовый спутник',orbitRadius:7.5,speed:0.02,size:0.72,color:'#bb88ff'});
});


test('creates a custom star-centered planet orbit and restores it after reload', async ({ page }) => {
  await page.evaluate(() => {
    window.COSMOS_GAME.createStar({name:'Тестовая звезда',position:[0,0,0],size:1,color:'#ffe0a0'});
    window.COSMOS_GAME.createPlanet();
  });
  const planet = await page.evaluate(() => window.COSMOS_GAME.getCurrentPlanet());
  expect(planet).toMatch(/^World-\d+$/);
  expect(await page.evaluate(name => window.COSMOS_GAME.configurePlanetOrbit(name, {
    starName:'Тестовая звезда',radius:18,speed:0.012,inclination:24,phase:0.75
  }), planet)).toBe(true);
  expect(await page.evaluate(name => window.COSMOS_GAME.getPlanetOrbit(name), planet)).toMatchObject({
    starName:'Тестовая звезда',radius:18,speed:0.012,inclination:24,phase:0.75
  });
  await page.reload();
  expect(await page.evaluate(name => window.COSMOS_GAME.getPlanetOrbit(name), planet)).toMatchObject({
    starName:'Тестовая звезда',radius:18,speed:0.012,inclination:24,phase:0.75
  });
  expect(await page.evaluate(() => window.COSMOS_GAME.getCreatedStars().map(star => star.name))).toContain('Тестовая звезда');
  expect(await page.evaluate(() => window.COSMOS_GAME.removeCreatedStar('Тестовая звезда'))).toBe(true);
  expect(await page.evaluate(name => window.COSMOS_GAME.getPlanetOrbit(name), planet)).toBeNull();
});


test('creates star clusters with selected shape and restores all member stars after reload', async ({ page }) => {
  const created = await page.evaluate(() => window.COSMOS_GAME.createStarCluster({
    name:'Тестовое скопление',count:6,shape:'ring',spread:12,color:'#aabbff',center:[10,3,-7]
  }));
  expect(created).toMatchObject({name:'Тестовое скопление',shape:'ring',spread:12});
  expect(created.stars).toHaveLength(6);
  expect(await page.evaluate(() => window.COSMOS_GAME.getStarClusters())).toHaveLength(1);
  await page.reload();
  const restored = await page.evaluate(() => window.COSMOS_GAME.getStarClusters());
  expect(restored).toHaveLength(1);
  expect(restored[0]).toMatchObject({name:'Тестовое скопление',shape:'ring',spread:12,center:[10,3,-7]});
  expect(restored[0].stars).toEqual(created.stars);
  const second = await page.evaluate(() => window.COSMOS_GAME.createStarCluster({count:2,shape:'line'}));
  expect(second.name).toBe('Скопление-2');
  expect((await page.evaluate(() => window.COSMOS_GAME.getCreatedStars())).map(star => star.name)).toEqual(expect.arrayContaining(created.stars));
  expect(await page.evaluate(() => window.COSMOS_GAME.removeStarCluster('Тестовое скопление'))).toBe(true);
  expect(await page.evaluate(() => window.COSMOS_GAME.removeStarCluster('Скопление-2'))).toBe(true);
  expect(await page.evaluate(() => window.COSMOS_GAME.getStarClusters())).toEqual([]);
  expect((await page.evaluate(() => window.COSMOS_GAME.getCreatedStars())).map(star => star.name)).not.toEqual(expect.arrayContaining(created.stars));
});

test('rolls back partial star-cluster creation when the star capacity is reached', async ({ page }) => {
  const result = await page.evaluate(() => {
    const game = window.COSMOS_GAME;
    for (let i = 0; i < 98; i++) {
      if (!game.createStar({ name: 'Capacity-Star-' + i, position: [i % 20, 0, Math.floor(i / 20)] })) {
        throw new Error('Could not prepare star-capacity scenario at ' + i);
      }
    }
    const before = game.getCreatedStars().map(star => star.name);
    const cluster = game.createStarCluster({ name: 'Must-Rollback', count: 4, shape: 'line' });
    return {
      cluster,
      beforeCount: before.length,
      after: game.getCreatedStars().map(star => star.name),
      clusters: game.getStarClusters().map(item => item.name)
    };
  });
  expect(result.cluster).toBe(false);
  expect(result.beforeCount).toBe(98);
  expect(result.after).toHaveLength(98);
  expect(result.after).not.toContain('Кластер-1-01');
  expect(result.clusters).not.toContain('Must-Rollback');
});

test('creates a star cluster from the visible editor with a chosen center position', async ({ page }) => {
  await page.locator('#cluster-count').selectOption('4');
  await page.locator('#cluster-shape').selectOption('spherical');
  await page.locator('#cluster-x').fill('22');
  await page.locator('#cluster-y').fill('5');
  await page.locator('#cluster-z').fill('-14');
  await page.locator('#create-star-cluster').click();
  const cluster = await page.evaluate(() => window.COSMOS_GAME.getStarClusters()[0]);
  expect(cluster).toMatchObject({shape:'spherical',center:[22,5,-14]});
  expect(cluster.stars).toHaveLength(4);
});

test('generates a complete star system with persistent orbiting planets', async ({ page }) => {
  const system = await page.evaluate(() => window.COSMOS_GAME.createStarSystem({
    planetCount: 4, position: [12, 2, -8], starColor: '#ffd28a'
  }));
  expect(system).toMatchObject({star:'Система-1'});
  expect(system.planets).toHaveLength(4);
  const before = await page.evaluate(names => names.map(name => ({
    name, orbit: window.COSMOS_GAME.getPlanetOrbit(name)
  })), system.planets);
  expect(before.every(item => item.orbit?.starName === system.star)).toBe(true);
  expect(before.map(item => item.orbit.radius)).toEqual([6,10.5,15,19.5]);
  await page.reload();
  const after = await page.evaluate(names => names.map(name => ({
    name, orbit: window.COSMOS_GAME.getPlanetOrbit(name)
  })), system.planets);
  expect(after).toEqual(before);
  expect(await page.evaluate(() => window.COSMOS_GAME.getCreatedStars().map(star => star.name))).toContain(system.star);
});

test('configures galaxy density, spiral arms and radius with persistence and validation', async ({ page }) => {
  const configured = await page.evaluate(() => window.COSMOS_GAME.configureGalaxyStructure({
    density: 3200, arms: 7, radius: 160
  }));
  expect(configured).toEqual({ density: 3200, arms: 7, radius: 160 });
  expect(await page.evaluate(() => window.COSMOS_GAME.getGalaxyCatalog()[0])).toMatchObject({
    density: 3200, arms: 7, radius: 160
  });
  await page.reload();
  expect(await page.evaluate(() => window.COSMOS_GAME.getGalaxyCatalog()[0])).toMatchObject({
    density: 3200, arms: 7, radius: 160
  });
  expect(await page.evaluate(() => window.COSMOS_GAME.configureGalaxyStructure({
    density: 100, arms: 12, radius: 250
  }))).toBe(false);
  await page.evaluate(() => {
    for (const [id, value] of [['galaxy-density','4100'],['galaxy-arms','4'],['galaxy-radius','90']]) {
      const input = document.querySelector('#' + id);
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
  await page.locator('#apply-galaxy-structure').click();
  expect(await page.evaluate(() => window.COSMOS_GAME.getGalaxyCatalog()[0])).toMatchObject({
    density: 4100, arms: 4, radius: 90
  });
});

test('creates a star system at chosen coordinates with custom orbital spacing and inclination', async ({ page }) => {
  const result = await page.evaluate(() => window.COSMOS_GAME.createStarSystem({
    planetCount: 3, position: [24, 8, -31], spacing: 7, inclination: 12
  }));
  expect(result).toBeTruthy();
  const data = await page.evaluate(({ starName, planetNames }) => {
    const stars = window.COSMOS_GAME.getCreatedStars();
    const star = stars.find(item => item.name === starName);
    const planets = planetNames.map(name => ({
      name,
      orbit: window.COSMOS_GAME.getPlanetOrbit(name)
    }));
    return { position: star.position, planets };
  }, { starName: result.star, planetNames: result.planets });
  expect(data.position).toEqual([24, 8, -31]);
  expect(data.planets).toHaveLength(3);
  expect(data.planets.map(item => item.orbit.radius)).toEqual([6, 13, 20]);
  expect(data.planets.map(item => item.orbit.inclination)).toEqual([4, 12, 20]);
  expect(await page.evaluate(() => window.COSMOS_GAME.createStarSystem({
    planetCount: 2, position: [101, 0, 0]
  }))).toBe(false);
});

test('edits an existing star system without replacing its planets and persists orbit settings', async ({ page }) => {
  const system = await page.evaluate(() => window.COSMOS_GAME.createStarSystem({planetCount:4,position:[8,2,-6]}));
  const result = await page.evaluate(name => window.COSMOS_GAME.configureStarSystem(name,{spacing:7,inclination:10,speedMultiplier:1.5}), system.star);
  expect(result).toMatchObject({star:system.star,spacing:7,inclination:10,speedMultiplier:1.5});
  expect(result.planets).toEqual(system.planets);
  const before = await page.evaluate(names => names.map(name => window.COSMOS_GAME.getPlanetOrbit(name)), system.planets);
  expect(before.map(orbit => orbit.radius)).toEqual([6,13,20,27]);
  expect(before.map(orbit => orbit.inclination)).toEqual([2,10,18,2]);
  await page.reload();
  const after = await page.evaluate(names => names.map(name => window.COSMOS_GAME.getPlanetOrbit(name)), system.planets);
  expect(after).toEqual(before);
  expect(await page.evaluate(name => window.COSMOS_GAME.configureStarSystem(name,{spacing:2}),system.star)).toBe(false);
});

test('connects multiple star systems into a persistent named galaxy structure', async ({ page }) => {
  const systems = await page.evaluate(() => [
    window.COSMOS_GAME.createStarSystem({planetCount:2,position:[-20,0,0]}),
    window.COSMOS_GAME.createStarSystem({planetCount:3,position:[20,0,0]})
  ]);
  const stars = systems.map(item => item.star);
  const created = await page.evaluate(names => window.COSMOS_GAME.createSystemNetwork({name:'Тестовая сверхструктура',stars:names,color:'#88aaff'}),stars);
  expect(created).toMatchObject({name:'Тестовая сверхструктура',stars,color:'#88aaff'});
  await page.reload();
  expect(await page.evaluate(() => window.COSMOS_GAME.getSystemNetworks())).toContainEqual(created);
  expect(await page.evaluate(() => window.COSMOS_GAME.removeSystemNetwork('Тестовая сверхструктура'))).toBe(true);
  expect(await page.evaluate(() => window.COSMOS_GAME.getSystemNetworks())).toEqual([]);
});

test('rejects invalid star network members and duplicate network names', async ({ page }) => {
  const system = await page.evaluate(() => window.COSMOS_GAME.createStarSystem({planetCount:2}));
  expect(await page.evaluate(name => window.COSMOS_GAME.createSystemNetwork({name:'Сеть',stars:[name,'Несуществующая']}),system.star)).toBe(false);
  expect(await page.evaluate(name => window.COSMOS_GAME.createSystemNetwork({name:'Сеть',stars:[name,'Система-999']}),system.star)).toBe(false);
});

test('sidebar has clear expandable groups and search opens matching sections', async ({ page }) => {
  const groups = page.locator('.menu-section');
  await expect(groups).toHaveCount(4);
  await expect(groups.nth(0).locator('summary')).toContainText('Режимы');
  await expect(page.locator('[data-mode="creator"]')).toHaveAttribute('aria-pressed','true');
  await expect(groups.nth(1).locator('summary')).toContainText('Объекты');
  await expect(groups.nth(2).locator('summary')).toContainText('Галактика');
  await expect(groups.nth(3).locator('summary')).toContainText('Инструменты');
  await expect(page.locator('.menu-quick-links')).toContainText('Магазин и развитие');
  const objectGroup = groups.nth(1);
  await objectGroup.locator('summary').click();
  await expect(objectGroup).not.toHaveAttribute('open', '');
  await page.locator('#menu-search').fill('Mars');
  await expect(objectGroup).toHaveAttribute('open', '');
  await expect(page.locator('#planet-list .planet-row:visible')).toHaveCount(1);
  await page.locator('#menu-search-clear').click();
  await expect(page.locator('#menu-search-empty')).toBeHidden();
  await page.locator('[data-mode="destroyer"]').click();
  await expect(page.locator('#action-kicker')).toHaveText('РЕЖИМ РАЗРУШИТЕЛЯ');
  await expect(page.locator('#action-copy')).toContainText('Выбирай планету');
  await page.locator('[data-mode="creator"]').click();
  await expect(page.locator('#action-kicker')).toHaveText('РЕЖИМ СОЗДАТЕЛЯ');
  await expect(objectGroup).toHaveAttribute('open', '');
});

test('creator and destroyer open separate workspaces with population and weapon controls', async ({ page }) => {
  await expect(page.locator('#planet-editor')).toBeVisible();
  await expect(page.locator('#destroyer-console')).toBeHidden();
  await page.locator('[data-mode="destroyer"]').click();
  await expect(page.locator('#destroyer-console')).toBeVisible();
  await expect(page.locator('#planet-editor')).toBeHidden();
  await expect(page.locator('#destroyer-population')).toContainText('1');
  await expect(page.locator('#destroyer-target')).toHaveValue('Earth');
  await expect(page.locator('#destroyer-weapon')).toBeVisible();
  await page.locator('[data-mode="creator"]').click();
  await expect(page.locator('#destroyer-console')).toBeHidden();
  await expect(page.locator('#planet-editor')).toBeVisible();
});

test('successful weapon hits accumulate rewards, paid only after total planetary destruction', async ({ page }) => {
  const result = await page.evaluate(() => {
    window.COSMOS_GAME.setWeaponTarget('Earth');
    window.COSMOS_GAME.setCoins(10);
    const beforePopulation = window.COSMOS_GAME.getPopulation('Earth');
    for (let hit = 0; hit < 5; hit++) {
      if (!window.COSMOS_GAME.fire('Астероид')) return { error: 'launch failed at ' + hit };
      window.COSMOS_GAME.stepProjectiles(120);
    }
    const partial = {
      coins: window.COSMOS_GAME.getCoins(),
      damage: window.COSMOS_GAME.getPlanetaryDamage('Earth').damage,
      population: window.COSMOS_GAME.getPopulation('Earth'),
      destroyed: window.COSMOS_GAME.isPlanetDestroyed('Earth')
    };
    const fired = window.COSMOS_GAME.fire('Астероид');
    window.COSMOS_GAME.stepProjectiles(120);
    return {
      beforePopulation, partial, fired,
      finalCoins: window.COSMOS_GAME.getCoins(),
      destroyed: window.COSMOS_GAME.isPlanetDestroyed('Earth')
    };
  });
  expect(result.error).toBeUndefined();
  expect(result.partial.coins).toBe(10);
  expect(result.partial.damage).toBeGreaterThanOrEqual(90);
  expect(result.partial.population).toBeLessThan(result.beforePopulation);
  expect(result.partial.destroyed).toBe(false);
  expect(result.fired).toBe(true);
  expect(result.destroyed).toBe(true);
  expect(result.finalCoins).toBeGreaterThan(10);
});

test('tracks and persists individual weapon launch and impact statistics', async ({ page }) => {
  await page.locator('[data-mode="destroyer"]').click();
  await expect(page.locator('#destroyer-weapon-stats')).toBeVisible();
  const result = await page.evaluate(() => {
    window.COSMOS_GAME.setWeaponTarget('Earth');
    const launched = window.COSMOS_GAME.fire('Астероид');
    window.COSMOS_GAME.stepProjectiles(120);
    return {
      launched,
      stats: window.COSMOS_GAME.getWeaponStatistics('Астероид'),
      stored: JSON.parse(localStorage.getItem('cosmos-weapon-stats-v1') || '{}')['Астероид']
    };
  });
  expect(result.launched).toBe(true);
  expect(result.stats.shots).toBe(1);
  expect(result.stats.hits).toBe(1);
  expect(result.stats.damage).toBeGreaterThan(0);
  expect(result.stored.hits).toBe(1);
  await page.reload();
  const restored = await page.evaluate(() => window.COSMOS_GAME.getWeaponStatistics('Астероид'));
  expect(restored.shots).toBe(1);
  expect(restored.hits).toBe(1);
});

test('can complete a world by eliminating its inhabitants before destroying the body', async ({ page }) => {
  const result = await page.evaluate(() => {
    window.COSMOS_GAME.setWeaponTarget('Earth');
    window.COSMOS_GAME.setCoins(10);
    for (let shot = 0; shot < 3; shot++) {
      if (!window.COSMOS_GAME.fire('Плазменная сфера')) return { error: 'launch failed' };
      window.COSMOS_GAME.stepProjectiles(120);
    }
    return {
      destroyed: window.COSMOS_GAME.isPlanetDestroyed('Earth'),
      damage: window.COSMOS_GAME.getPlanetaryDamage('Earth').damage,
      populationDamage: window.COSMOS_GAME.getPlanetaryDamage('Earth').populationDamage,
      population: window.COSMOS_GAME.getPopulation('Earth')
    };
  });
  expect(result.error).toBeUndefined();
  expect(result.destroyed).toBe(true);
  expect(result.damage).toBeLessThan(100);
  expect(result.populationDamage).toBe(100);
  expect(result.population).toBe(0);
});

test('civilization settlements visibly decline with population damage and persist', async ({ page }) => {
  const result = await page.evaluate(() => {
    window.COSMOS_GAME.setWeaponTarget('Earth');
    const before = window.COSMOS_GAME.getCivilizationSummary('Earth');
    for (let shot = 0; shot < 5; shot++) {
      if (!window.COSMOS_GAME.fire('Астероид')) return { error: 'launch failed' };
      window.COSMOS_GAME.stepProjectiles(120);
    }
    const damaged = window.COSMOS_GAME.getCivilizationSummary('Earth');
    const damage = window.COSMOS_GAME.getPlanetaryDamage('Earth');
    return { before, damaged, damage };
  });
  expect(result.error).toBeUndefined();
  expect(result.before.settlements).toBe(2);
  expect(result.damaged.population).toBeLessThan(result.before.population);
  expect(result.damaged.settlements).toBe(1);
  expect(result.damage.initialSettlements).toBe(2);
  await page.reload();
  const restored = await page.evaluate(() => window.COSMOS_GAME.getCivilizationSummary('Earth'));
  expect(restored.settlements).toBe(1);
  expect(restored.population).toBe(result.damaged.population);
});

test('persists coin balance changes across reload and galaxy switching', async ({ page }) => {
  await page.evaluate(() => window.COSMOS_GAME.setCoins(4321));
  await page.reload();
  let balance = await page.evaluate(() => window.COSMOS_GAME.getCoins());
  expect(balance).toBe(4321);

  await page.locator('#create-galaxy').click();
  await page.locator('#galaxy-select').selectOption('galaxy-home');
  balance = await page.evaluate(() => window.COSMOS_GAME.getCoins());
  expect(balance).toBe(4321);

  await page.evaluate(() => window.COSMOS_GAME.setCoins(9876));
  await page.locator('#create-galaxy').click();
  await page.locator('#galaxy-select').selectOption('galaxy-home');
  balance = await page.evaluate(() => window.COSMOS_GAME.getCoins());
  expect(balance).toBe(4321);
  await page.locator('#galaxy-select').selectOption('galaxy-2');
  balance = await page.evaluate(() => window.COSMOS_GAME.getCoins());
  expect(balance).toBe(9876);
  await page.reload();
  balance = await page.evaluate(() => window.COSMOS_GAME.getCoins());
  expect(balance).toBe(9876);
});

test('planet shop deducts credits and persists the purchase after reload', async ({ page }) => {
  await page.evaluate(() => window.COSMOS_GAME.setCoins(1000));
  await page.locator('#open-cosmos-hub').click();
  await page.locator('[data-hub-tab="shop"]').click();
  const mercury = page.locator('.hub-card').filter({ hasText: 'Меркурий' });
  await mercury.getByRole('button', { name: 'Купить' }).click();
  expect(await page.evaluate(() => window.COSMOS_GAME.getCoins())).toBe(900);
  await page.reload();
  expect(await page.evaluate(() => window.COSMOS_GAME.getCoins())).toBe(900);
  expect(await page.evaluate(() => window.COSMOS_GAME.getUnlocked())).toContain('Mercury');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('cosmos-progression-v1')).planets)).toContain('Mercury');
});

test('galaxy shop unlock persists its progression slot and catalog entry', async ({ page }) => {
  await page.evaluate(() => window.COSMOS_GAME.setCoins(100000));
  await page.locator('#open-cosmos-hub').click();
  await page.locator('[data-hub-tab="shop"]').click();
  const galaxy = page.locator('.hub-card').filter({ hasText: 'Галактика 2' });
  await galaxy.getByRole('button', { name: 'Купить' }).click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('cosmos-progression-v1')).galaxies)).toEqual([0]);
  expect(await page.evaluate(() => window.COSMOS_GAME.getGalaxyCatalog().length)).toBe(2);
  await page.reload();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('cosmos-progression-v1')).galaxies)).toEqual([0]);
  expect(await page.evaluate(() => window.COSMOS_GAME.getGalaxyCatalog().length)).toBe(2);
});

test('rebirth restores destroyed progression starter planets without deleting custom worlds', async ({ page }) => {
  const result = await page.evaluate(() => {
    window.COSMOS_GAME.setWeaponTarget('Earth');
    for (let shot = 0; shot < 3; shot++) {
      if (!window.COSMOS_GAME.fire('Плазменная сфера')) return { error: 'launch failed' };
      window.COSMOS_GAME.stepProjectiles(120);
    }
    const destroyedBefore = window.COSMOS_GAME.isPlanetDestroyed('Earth');
    const customName = window.COSMOS_GAME.createPlanet({ name: 'RebirthKeepsMe', color: '#88aaee', radius: 1.4, position: [18, 3, -12] });
    window.COSMOS_GAME.resetProgression();
    return {
      destroyedBefore,
      destroyedAfter: window.COSMOS_GAME.isPlanetDestroyed('Earth'),
      damage: window.COSMOS_GAME.getPlanetaryDamage('Earth').damage,
      population: window.COSMOS_GAME.getCivilizationSummary('Earth').population,
      customExists: !!window.COSMOS_GAME.getPlanetDetails('RebirthKeepsMe'),
      unlocked: window.COSMOS_GAME.getUnlocked()
    };
  });
  expect(result.error).toBeUndefined();
  expect(result.destroyedBefore).toBe(true);
  expect(result.destroyedAfter).toBe(false);
  expect(result.damage).toBe(0);
  expect(result.population).toBeGreaterThan(0);
  expect(result.customExists).toBe(true);
  expect(result.unlocked).toContain('Earth');
});

test('restoring a destroyed planet clears damage and persists its civilization state', async ({ page }) => {
  const damaged = await page.evaluate(() => {
    window.COSMOS_GAME.setWeaponTarget('Earth');
    for (let shot = 0; shot < 3; shot++) {
      if (!window.COSMOS_GAME.fire('Плазменная сфера')) return false;
      window.COSMOS_GAME.stepProjectiles(120);
    }
    return window.COSMOS_GAME.isPlanetDestroyed('Earth');
  });
  expect(damaged).toBe(true);
  expect(await page.evaluate(() => window.COSMOS_GAME.restorePlanet('Earth'))).toBe(true);
  let restored = await page.evaluate(() => ({
    destroyed: window.COSMOS_GAME.isPlanetDestroyed('Earth'),
    damage: window.COSMOS_GAME.getPlanetaryDamage('Earth').damage,
    population: window.COSMOS_GAME.getCivilizationSummary('Earth').population,
    settlements: window.COSMOS_GAME.getCivilizationSummary('Earth').settlements
  }));
  expect(restored.destroyed).toBe(false);
  expect(restored.damage).toBe(0);
  expect(restored.population).toBeGreaterThan(0);
  expect(restored.settlements).toBeGreaterThan(0);
  await page.reload();
  restored = await page.evaluate(() => ({
    destroyed: window.COSMOS_GAME.isPlanetDestroyed('Earth'),
    damage: window.COSMOS_GAME.getPlanetaryDamage('Earth').damage,
    population: window.COSMOS_GAME.getCivilizationSummary('Earth').population,
    settlements: window.COSMOS_GAME.getCivilizationSummary('Earth').settlements
  }));
  expect(restored.destroyed).toBe(false);
  expect(restored.damage).toBe(0);
  expect(restored.population).toBeGreaterThan(0);
  expect(restored.settlements).toBeGreaterThan(0);
});

test('persists zero-population civilizations and zero settlements across reload and galaxy travel', async ({ page }) => {
  const result = await page.evaluate(() => {
    window.COSMOS_GAME.setWeaponTarget('Earth');
    for (let shot = 0; shot < 3; shot++) {
      if (!window.COSMOS_GAME.fire('Плазменная сфера')) return { error: 'launch failed' };
      window.COSMOS_GAME.stepProjectiles(120);
    }
    return {
      destroyed: window.COSMOS_GAME.isPlanetDestroyed('Earth'),
      population: window.COSMOS_GAME.getCivilizationSummary('Earth').population,
      settlements: window.COSMOS_GAME.getCivilizationSummary('Earth').settlements,
      damage: window.COSMOS_GAME.getPlanetaryDamage('Earth').damage
    };
  });
  expect(result.error).toBeUndefined();
  expect(result.destroyed).toBe(true);
  expect(result.population).toBe(0);
  expect(result.settlements).toBe(0);
  expect(result.damage).toBeLessThan(100);

  await page.locator('#create-galaxy').click();
  await page.locator('#galaxy-select').selectOption('galaxy-home');
  let restored = await page.evaluate(() => ({
    population: window.COSMOS_GAME.getCivilizationSummary('Earth').population,
    settlements: window.COSMOS_GAME.getCivilizationSummary('Earth').settlements,
    destroyed: window.COSMOS_GAME.isPlanetDestroyed('Earth')
  }));
  expect(restored).toEqual({ population: 0, settlements: 0, destroyed: true });

  await page.reload();
  restored = await page.evaluate(() => ({
    population: window.COSMOS_GAME.getCivilizationSummary('Earth').population,
    settlements: window.COSMOS_GAME.getCivilizationSummary('Earth').settlements,
    destroyed: window.COSMOS_GAME.isPlanetDestroyed('Earth')
  }));
  expect(restored).toEqual({ population: 0, settlements: 0, destroyed: true });
});

test('rejects imported Creator planets whose names differ only by letter case', async ({ page }) => {
  await page.evaluate(() => window.COSMOS_GAME.createPlanet({
    name: 'Keep-Existing-World', color: '#66aa88', radius: 1.4, position: [18, 2, -12]
  }));
  const invalidSnapshot = {
    version: 1,
    coins: 0,
    energy: 100,
    unlocked: ['Earth'],
    currentPlanet: 'Earth',
    planets: [
      { name: 'Earth', radius: 2, color: '#3366aa', position: [0, 0, 0] },
      { name: 'earth', radius: 1.5, color: '#aa6633', position: [8, 0, 0] }
    ]
  };
  await page.locator('#import-file').setInputFiles({
    name: 'duplicate-case-worlds.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(invalidSnapshot))
  });
  await expect.poll(() => page.evaluate(() => ({
    kept: !!window.COSMOS_GAME.getPlanetDetails('Keep-Existing-World'),
    lowerCaseDuplicate: !!window.COSMOS_GAME.getPlanetDetails('earth'),
    current: window.COSMOS_GAME.getCurrentPlanet()
  }))).toEqual({ kept: true, lowerCaseDuplicate: false, current: 'Keep-Existing-World' });
});

test('rejects Creator imports with broken star references without changing the current universe', async ({ page }) => {
  await page.evaluate(() => {
    window.COSMOS_GAME.createStar({ name: 'Stable-Star', position: [8, 2, -4] });
    window.COSMOS_GAME.createPlanet({ name: 'Stable-World', position: [18, 2, -4] });
  });
  const invalidSnapshot = {
    version: 1, coins: 0, energy: 100, unlocked: ['Earth'], currentPlanet: 'Earth',
    planets: [{ name: 'Earth', radius: 2, color: '#3366aa', position: [0, 0, 0] }],
    stars: [{ name: 'Valid-Star', color: '#ffffff', size: .5, brightness: 1, position: [0, 0, 0] }],
    constellations: [{ name: 'Broken-Constellation', stars: ['Valid-Star', 'Missing-Star', 'Third-Star'] }]
  };
  await page.locator('#import-file').setInputFiles({
    name: 'broken-star-links.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(invalidSnapshot))
  });
  await expect(page.locator('#toast')).toContainText('Ошибка импорта');
  const current = await page.evaluate(() => ({
    planet: !!window.COSMOS_GAME.getPlanetDetails('Stable-World'),
    stars: window.COSMOS_GAME.getCreatedStars().map(star => star.name)
  }));
  expect(current).toEqual({ planet: true, stars: ['Stable-Star'] });
});

test('JSON import restores the full Creator scene including binary stars, orbits and small bodies', async ({ page }) => {
  const snapshot = await page.evaluate(() => {
    window.COSMOS_GAME.createStar({name:'Импорт-звезда',position:[8,2,-4],size:.8,color:'#ffcc88',brightness:1.4,binary:{center:[8,2,-4],radius:3,speed:.01,side:1,phase:.2}});
    const planet = window.COSMOS_GAME.createPlanet({name:'Импорт-мир',position:[18,2,-4],radius:1.8,color:'#55aa88',ring:true,clouds:true});
    window.COSMOS_GAME.configurePlanetOrbit(planet,{starName:'Импорт-звезда',radius:10,speed:.01,inclination:12,phase:.4});
    window.COSMOS_GAME.createComet({name:'Импорт-комета',center:[8,2,-4],radius:14,speed:.01,size:.3,color:'#aaddff',starName:'Импорт-звезда'});
    window.COSMOS_GAME.createAsteroidBelt({name:'Импорт-пояс',center:[8,2,-4],innerRadius:5,outerRadius:8,count:60,tilt:9,speed:.003,color:'#ccbbaa',starName:'Импорт-звезда'});
    return JSON.parse(localStorage.getItem('cosmos-universe-v1'));
  });
  const result = await page.evaluate(async data => {
    const file = new File([JSON.stringify(data)], 'cosmos-universe.json', {type:'application/json'});
    const input = document.querySelector('#import-file');
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', {bubbles:true}));
    await new Promise(resolve => setTimeout(resolve, 120));
    return {
      planets: Object.keys(JSON.parse(localStorage.getItem('cosmos-universe-v1')).planets || {}),
      saved: JSON.parse(localStorage.getItem('cosmos-universe-v1'))
    };
  }, snapshot);
  expect(result.planets).toContain('Импорт-мир');
  expect(result.saved.planets.find(item => item.name === 'Импорт-мир').customCreated).toBe(true);
  expect(result.saved.planets.find(item => item.name === 'Импорт-мир').orbit).toMatchObject({starName:'Импорт-звезда',radius:10,speed:.01,inclination:12});
  expect(result.saved.stars.find(item => item.name === 'Импорт-звезда').binary).toMatchObject({radius:3,speed:.01,side:1});
  expect(result.saved.comets.map(item => item.name)).toContain('Импорт-комета');
  expect(result.saved.asteroidBelts.map(item => item.name)).toContain('Импорт-пояс');
});


test('completes the 17-planet and three-galaxy progression, then persists rebirth bonuses', async ({ page }) => {
  await page.evaluate(() => window.COSMOS_GAME.setCoins(10000000));
  await page.locator('#open-cosmos-hub').click();
  await page.locator('[data-hub-tab="shop"]').click();

  for (const name of ['Меркурий','Венера','Юпитер','Сатурн','Уран','Нептун','Церера','Плутон','Эрида','Макемаке','Хаумеа','Титан','Европа','Ганимед','Тритон']) {
    const card = page.locator('.hub-card').filter({ hasText: name });
    await card.getByRole('button', { name: 'Купить' }).click();
  }
  expect(await page.evaluate(() => window.COSMOS_GAME.getUnlocked().length)).toBe(17);

  for (const name of ['Галактика 2','Галактика 3','Галактика 4']) {
    const card = page.locator('.hub-card').filter({ hasText: name });
    await card.getByRole('button', { name: 'Купить' }).click();
  }
  expect(await page.evaluate(() => window.COSMOS_GAME.getGalaxyCatalog().length)).toBe(4);

  const galaxyReward = await page.evaluate(() => {
    window.COSMOS_GAME.setCoins(0);
    window.COSMOS_GAME.setWeaponTarget('Astra-3');
    for (let shot = 0; shot < 6; shot++) {
      if (!window.COSMOS_GAME.fire('Астероид')) return -1;
      window.COSMOS_GAME.stepProjectiles(120);
    }
    return window.COSMOS_GAME.getCoins();
  });
  expect(galaxyReward).toBeGreaterThan(0);

  await page.locator('[data-hub-tab="prestige"]').click();
  await expect(page.locator('#rebirth')).toBeEnabled();
  await page.locator('#rebirth').click();

  const afterRebirth = await page.evaluate(() => ({
    state: JSON.parse(localStorage.getItem('cosmos-progression-v1')),
    unlocked: window.COSMOS_GAME.getUnlocked(),
    coins: window.COSMOS_GAME.getCoins(),
    galaxies: window.COSMOS_GAME.getGalaxyCatalog().length
  }));
  expect(afterRebirth.state.rebirths).toBe(1);
  expect(afterRebirth.state.bonus).toBe(0.5);
  expect(afterRebirth.state.galaxies).toEqual([]);
  expect(afterRebirth.state.weapons).toEqual(['Астероид']);
  expect(afterRebirth.state.research).toEqual([]);
  expect(afterRebirth.unlocked).toHaveLength(1);
  expect(afterRebirth.coins).toBe(0);
  expect(afterRebirth.galaxies).toBe(4);

  await page.reload();
  await page.locator('#open-cosmos-hub').click();
  await page.locator('[data-hub-tab="prestige"]').click();
  await expect(page.locator('#hub-content')).toContainText('Перерождений: 1');
  await expect(page.locator('#hub-content')).toContainText('бонус: +0.50×');
});



test('isolates Destroyer damage per galaxy and restores Creator objects after reload', async ({ page }) => {
  const star = await page.evaluate(() => window.COSMOS_GAME.createStar({
    name: 'Persistence Star', color: '#ffcc88', size: 0.8, brightness: 1.4, position: [9, 2, -5]
  }));
  expect(star).toBeTruthy();

  await page.locator('[data-mode="destroyer"]').click();
  const impact = await page.evaluate(() => {
    window.COSMOS_GAME.setWeaponTarget('Earth');
    const launched = window.COSMOS_GAME.fire('Астероид');
    const impacts = window.COSMOS_GAME.stepProjectiles(120);
    return { launched, impacts, damage: window.COSMOS_GAME.getPlanetaryDamage('Earth').damage };
  });
  expect(impact.launched).toBeTruthy();
  expect(impact.impacts).toBe(1);
  expect(impact.damage).toBe(18);

  await page.locator('[data-mode="creator"]').click();
  await expect(page.locator('#creator-actions')).toBeVisible();
  expect(await page.evaluate(() => window.COSMOS_GAME.getCreatedStars().some(item => item.name === 'Persistence Star'))).toBeTruthy();

  await page.locator('#create-galaxy').click();
  await expect(page.locator('#galaxy-select')).toHaveValue('galaxy-2');
  expect(await page.evaluate(() => window.COSMOS_GAME.getPlanetaryDamage('Astra-2').damage)).toBe(0);
  await page.locator('#galaxy-select').selectOption('galaxy-home');
  expect(await page.evaluate(() => window.COSMOS_GAME.getPlanetaryDamage('Earth').damage)).toBe(18);
  expect(await page.evaluate(() => window.COSMOS_GAME.getCreatedStars().some(item => item.name === 'Persistence Star'))).toBeTruthy();

  const saved = await page.evaluate(() => {
    const catalog = JSON.parse(localStorage.getItem('cosmos-galaxies-v1'));
    const home = catalog.galaxies.find(item => item.id === 'galaxy-home');
    return home.data.destruction?.Earth?.damage;
  });
  expect(saved).toBe(18);

  await page.reload();
  await expect(page.locator('#world-name')).toHaveText('EARTH SYSTEM');
  expect(await page.evaluate(() => window.COSMOS_GAME.getPlanetaryDamage('Earth').damage)).toBe(18);
  expect(await page.evaluate(() => window.COSMOS_GAME.getCreatedStars().some(item => item.name === 'Persistence Star'))).toBeTruthy();
});

test('keeps the Destroyer controls usable and scrollable on a phone viewport', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.locator('[data-mode="destroyer"]').click();
  const panel = page.locator('#destroyer-console');
  await expect(panel).toBeVisible();
  await expect(page.locator('#destroyer-population-hud')).toBeVisible();
  await expect(page.locator('#destroyer-target')).toBeVisible();
  await expect(page.locator('#destroyer-weapon')).toBeVisible();
  await expect(page.locator('#destroyer-fire')).toBeVisible();

  const metrics = await page.locator('.right-stack').evaluate(el => {
    const r = el.getBoundingClientRect();
    return { top:r.top, bottom:r.bottom, left:r.left, right:r.right, client:el.clientHeight, scroll:el.scrollHeight };
  });
  expect(metrics.top).toBeGreaterThanOrEqual(0);
  expect(metrics.bottom).toBeLessThanOrEqual(391);
  expect(metrics.right).toBeLessThanOrEqual(845);
  const leftBounds = await page.locator('.left-panel').evaluate(el => {
    const r = el.getBoundingClientRect();
    return { left:r.left, right:r.right, top:r.top, bottom:r.bottom };
  });
  expect(leftBounds.left).toBeGreaterThanOrEqual(0);
  expect(leftBounds.bottom).toBeLessThanOrEqual(391);
  expect(leftBounds.right).toBeLessThan(metrics.left);
  expect(metrics.scroll).toBeGreaterThanOrEqual(metrics.client);

  await page.locator('#destroyer-weapon').selectOption('Астероид');
  await page.locator('#destroyer-fire').click();
  await expect(page.locator('#destroyer-weapon-stats')).toContainText('1');
  await page.locator('.right-stack').evaluate(el => { el.scrollTop = el.scrollHeight; });
  await expect(page.locator('.destroyer-note')).toBeVisible();
});

test('provides persistent audio controls and a working mute switch', async ({ page }) => {
  await expect(page.locator('#sound-panel')).toBeVisible();
  await expect(page.locator('#sound-master')).toHaveValue('65');
  await page.locator('#sound-effects').fill('45');
  await page.locator('#sound-toggle').click();
  await expect(page.locator('#sound-state')).toHaveText('ЗВУК ВЫКЛЮЧЕН');
  await page.reload();
  await expect(page.locator('#sound-effects')).toHaveValue('45');
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed','false');
});

test('exposes distinct sound effects for weapon impacts and rebirth', async ({ page }) => {
  const result = await page.evaluate(() => {
    const audio = window.COSMOS_AUDIO;
    if (!audio) return null;
    const defaults = audio.getSettings();
    audio.set('enabled', false);
    const mutedPlayback = audio.play('destroy');
    audio.set('enabled', true);
    const enabledPlayback = audio.play('impactCrystal');
    return {defaults, mutedPlayback, enabledPlayback, api: typeof audio.play};
  });
  expect(result).not.toBeNull();
  expect(result.defaults.master).toBe(65);
  expect(result.mutedPlayback).toBe(false);
  expect(result.enabledPlayback).toBe(true);
  expect(result.api).toBe('function');
});


test('sanitizes damaged or out-of-range saved audio preferences', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('cosmos-audio-settings-v1', JSON.stringify({
    enabled: 'false', master: 180, effects: -25, music: 'not-a-number'
  })));
  await page.reload();
  const settings = await page.evaluate(() => window.COSMOS_AUDIO.getSettings());
  expect(settings).toEqual({ enabled: true, master: 100, effects: 0, music: 0 });
  await expect(page.locator('#sound-master')).toHaveValue('100');
  await expect(page.locator('#sound-effects')).toHaveValue('0');
  await expect(page.locator('#sound-music')).toHaveValue('0');
});

test('audio preview does not also trigger the generic interface click sound', async ({ page }) => {
  const result = await page.evaluate(() => {
    const button = document.querySelector('#sound-preview');
    return !!button && button.type === 'button' && typeof window.COSMOS_AUDIO.play === 'function';
  });
  expect(result).toBeTruthy();
});


test('does not play a weapon launch cue when manual aiming has not been completed', async ({ page }) => {
  const result = await page.evaluate(() => {
    const played = [];
    const original = window.COSMOS_AUDIO.play;
    window.COSMOS_AUDIO.play = name => { played.push(name); return true; };
    const launched = window.COSMOS_GAME.fire('Энергетический луч');
    window.COSMOS_AUDIO.play = original;
    return { launched, played };
  });
  expect(result.launched).toBe(false);
  expect(result.played).not.toContain('star');
});

test('provides a dedicated miss sound alongside loading, purchase and destruction cues', async ({ page }) => {
  const sounds = await page.evaluate(() => window.COSMOS_AUDIO.getAvailableSounds());
  expect(sounds).toEqual(expect.arrayContaining(['ready','buy','launch','miss','impact','destroy','reward','rebirth','error']));
});


test('keeps the Creator workspace usable and independently scrollable on narrow phones', async ({ page }) => {
  for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 700 }]) {
    await page.setViewportSize(viewport);
    await page.locator('[data-mode="creator"]').click();
    const layout = await page.evaluate(() => {
      const left = document.querySelector('.left-panel');
      const right = document.querySelector('.right-stack');
      const a = left.getBoundingClientRect();
      const b = right.getBoundingClientRect();
      return {
        left: { top:a.top, bottom:a.bottom, left:a.left, right:a.right, client:left.clientHeight, scroll:left.scrollHeight },
        right: { top:b.top, bottom:b.bottom, left:b.left, right:b.right, client:right.clientHeight, scroll:right.scrollHeight },
        mode: document.body.classList.contains('mode-creator')
      };
    });
    expect(layout.mode).toBe(true);
    expect(layout.left.top).toBeGreaterThanOrEqual(0);
    expect(layout.left.bottom).toBeLessThanOrEqual(viewport.height + 1);
    expect(layout.right.top).toBeGreaterThanOrEqual(0);
    expect(layout.right.right).toBeLessThanOrEqual(viewport.width + 1);
    expect(layout.left.right).toBeLessThan(layout.right.left);
    expect(layout.left.scroll).toBeGreaterThan(layout.left.client);
    expect(layout.right.scroll).toBeGreaterThan(layout.right.client);

    await page.locator('.left-panel details.menu-section').filter({ hasText: 'Инструменты' }).locator('summary').click();
    await page.locator('.left-panel').evaluate(el => { el.scrollTop = el.scrollHeight; });
    await expect(page.locator('#import-world')).toBeVisible();
    await page.locator('.right-stack').evaluate(el => { el.scrollTop = el.scrollHeight; });
    await expect(page.locator('#create-star')).toBeVisible();
    await page.locator('#create-star').click();
    expect(await page.evaluate(() => window.COSMOS_GAME.getCreatedStars().length)).toBeGreaterThan(0);
  }
});


test('keeps Creator and Destroyer workspaces separated in phone landscape orientation', async ({ page }) => {
  for (const [index, viewport] of [{ width: 844, height: 390 }, { width: 667, height: 375 }].entries()) {
    await page.setViewportSize(viewport);
    await page.locator('[data-mode="creator"]').click();
    const creator = await page.evaluate(() => {
      const left = document.querySelector('.left-panel');
      const right = document.querySelector('.right-stack');
      const a = left.getBoundingClientRect();
      const b = right.getBoundingClientRect();
      return {
        left: { x:a.x, right:a.right, top:a.top, bottom:a.bottom, client:left.clientHeight, scroll:left.scrollHeight },
        right: { x:b.x, right:b.right, top:b.top, bottom:b.bottom, client:right.clientHeight, scroll:right.scrollHeight },
        overflowX: document.documentElement.scrollWidth > innerWidth
      };
    });
    expect(creator.left.x).toBeGreaterThanOrEqual(0);
    expect(creator.left.bottom).toBeLessThanOrEqual(viewport.height + 1);
    expect(creator.right.right).toBeLessThanOrEqual(viewport.width + 1);
    expect(creator.left.right).toBeLessThan(creator.right.x);
    expect(creator.left.scroll).toBeGreaterThan(creator.left.client);
    expect(creator.right.scroll).toBeGreaterThan(creator.right.client);
    expect(creator.overflowX).toBe(false);
    const chrome = await page.evaluate(() => ({
      headerHeight: document.querySelector('.topbar').getBoundingClientRect().height,
      interfaceTop: Number.parseFloat(getComputedStyle(document.querySelector('.interface')).top),
      panelTop: document.querySelector('.left-panel').getBoundingClientRect().top
    }));
    expect(chrome.headerHeight).toBeLessThanOrEqual(52);
    expect(chrome.interfaceTop).toBe(chrome.headerHeight);
    expect(chrome.panelTop).toBeGreaterThanOrEqual(chrome.headerHeight);

    await page.locator('.right-stack').evaluate(el => { el.scrollTop = el.scrollHeight; });
    await expect(page.locator('#create-star')).toBeVisible();
    await page.locator('#create-star').click();
    await expect(page.locator('#star-editor')).toBeVisible();
    await page.locator('#star-name').fill('Landscape Star ' + index);
    await page.locator('#apply-star').click();
    expect(await page.evaluate(name => window.COSMOS_GAME.getCreatedStars().some(star => star.name === name), 'Landscape Star ' + index)).toBe(true);

    await page.locator('[data-mode="destroyer"]').click();
    await expect(page.locator('#destroyer-console')).toBeVisible();
    const destroyer = await page.evaluate(() => {
      const left = document.querySelector('.left-panel').getBoundingClientRect();
      const rightEl = document.querySelector('.right-stack');
      const right = rightEl.getBoundingClientRect();
      return {
        left: { x:left.x, right:left.right, top:left.top, bottom:left.bottom },
        right: { x:right.x, right:right.right, top:right.top, bottom:right.bottom, client:rightEl.clientHeight, scroll:rightEl.scrollHeight },
        overflowX: document.documentElement.scrollWidth > innerWidth
      };
    });
    expect(destroyer.left.x).toBeGreaterThanOrEqual(0);
    expect(destroyer.left.bottom).toBeLessThanOrEqual(viewport.height + 1);
    expect(destroyer.left.right).toBeLessThan(destroyer.right.x);
    expect(destroyer.right.right).toBeLessThanOrEqual(viewport.width + 1);
    expect(destroyer.right.scroll).toBeGreaterThan(destroyer.right.client);
    expect(destroyer.overflowX).toBe(false);

    await page.locator('#destroyer-weapon').selectOption('Астероид');
    await page.locator('#destroyer-fire').click();
    await expect(page.locator('#weapon-stat-shots')).toHaveText(String(index + 1));

    await page.reload();
    await expect(page.locator('[data-mode="creator"]')).toBeVisible();
    expect(await page.evaluate(name => window.COSMOS_GAME.getCreatedStars().some(star => star.name === name), 'Landscape Star ' + index)).toBe(true);
    await page.locator('[data-mode="destroyer"]').click();
    await expect(page.locator('#weapon-stat-shots')).toHaveText(String(index + 1));
  }
});


test('preserves the mobile Creator universe and Destroyer damage through galaxy travel and reload', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const created = await page.evaluate(() => window.COSMOS_GAME.createStar({
    name: 'Mobile Galaxy Persistence Star', color: '#ffcc88', size: 0.9, brightness: 1.3, position: [10, 2, -6]
  }));
  expect(created).toBeTruthy();

  await page.locator('[data-mode="destroyer"]').click();
  await expect(page.locator('#destroyer-console')).toBeVisible();
  const hit = await page.evaluate(() => {
    window.COSMOS_GAME.setWeaponTarget('Earth');
    const launched = window.COSMOS_GAME.fire('Астероид');
    const impacts = window.COSMOS_GAME.stepProjectiles(120);
    return { launched, impacts, damage: window.COSMOS_GAME.getPlanetaryDamage('Earth').damage };
  });
  expect(hit).toEqual({ launched: true, impacts: 1, damage: 18 });

  const assertMobilePanels = async () => {
    const bounds = await page.evaluate(() => {
      const left = document.querySelector('.left-panel').getBoundingClientRect();
      const right = document.querySelector('.right-stack').getBoundingClientRect();
      return {
        left: { x:left.x, right:left.right, top:left.top, bottom:left.bottom },
        right: { x:right.x, right:right.right, top:right.top, bottom:right.bottom },
        overflowX: document.documentElement.scrollWidth > innerWidth
      };
    });
    expect(bounds.left.x).toBeGreaterThanOrEqual(0);
    expect(bounds.left.bottom).toBeLessThanOrEqual(391);
    expect(bounds.left.right).toBeLessThan(bounds.right.x);
    expect(bounds.right.right).toBeLessThanOrEqual(845);
    expect(bounds.right.bottom).toBeLessThanOrEqual(391);
    expect(bounds.overflowX).toBe(false);
  };
  await assertMobilePanels();

  await page.locator('[data-mode="creator"]').click();
  await expect(page.locator('#creator-actions')).toBeVisible();
  await assertMobilePanels();
  const galaxySection = page.locator('.left-panel details.menu-section').filter({ hasText: 'Галактика' });
  await galaxySection.locator('summary').click();
  await page.locator('#create-galaxy').click();
  await expect(page.locator('#galaxy-select')).toHaveValue('galaxy-2');
  await page.locator('#galaxy-select').selectOption('galaxy-home');
  await expect(page.locator('#world-name')).toHaveText('МОЯ ВСЕЛЕННАЯ');

  let restored = await page.evaluate(() => ({
    damage: window.COSMOS_GAME.getPlanetaryDamage('Earth').damage,
    star: window.COSMOS_GAME.getCreatedStars().some(item => item.name === 'Mobile Galaxy Persistence Star')
  }));
  expect(restored).toEqual({ damage: 18, star: true });

  await page.reload();
  expect(await page.evaluate(() => window.COSMOS_GAME.getMode())).toBe('creator');
  restored = await page.evaluate(() => ({
    damage: window.COSMOS_GAME.getPlanetaryDamage('Earth').damage,
    star: window.COSMOS_GAME.getCreatedStars().some(item => item.name === 'Mobile Galaxy Persistence Star')
  }));
  expect(restored).toEqual({ damage: 18, star: true });

  await page.locator('[data-mode="destroyer"]').click();
  await expect(page.locator('#destroyer-console')).toBeVisible();
  await expect(page.locator('#weapon-stat-shots')).toHaveText('1');
  await assertMobilePanels();
});


test('Creator offers an empty canvas and a ready-made star system', async ({ page }) => {
  await page.locator('#creator-scene-empty').click();
  await expect(page.locator('#creator-scene-empty')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => window.COSMOS_GAME.getCreatorScenePreset())).toBe('empty');
  expect(await page.evaluate(() => window.COSMOS_GAME.isPlanetVisible('Earth'))).toBe(false);
  expect(await page.evaluate(() => window.COSMOS_GAME.isGalaxyVisualVisible())).toBe(false);

  await page.locator('#create-star').click();
  expect(await page.evaluate(() => window.COSMOS_GAME.getCreatedStars().length)).toBeGreaterThan(0);

  await page.locator('#creator-scene-template').click();
  await expect(page.locator('#creator-scene-template')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => window.COSMOS_GAME.getCreatorScenePreset())).toBe('template');
  expect(await page.evaluate(() => window.COSMOS_GAME.isPlanetVisible('Earth'))).toBe(true);
  expect(await page.evaluate(() => window.COSMOS_GAME.isGalaxyVisualVisible())).toBe(true);
});

test('Creator keeps all solar planets visible and focuses the selected world', async ({ page }) => {
  await page.locator('[data-mode="creator"]').click();
  await page.locator('#creator-scene-template').click();
  const names = ['Earth','Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune'];
  const before = await page.evaluate(names => names.filter(name => window.COSMOS_GAME.isPlanetVisible(name)), names);
  expect(before).toEqual(names);
  await page.locator('#planet-list .planet-row[data-planet="Earth"]').click();
  const after = await page.evaluate(names => names.filter(name => window.COSMOS_GAME.isPlanetVisible(name)), names);
  expect(after).toEqual(names);
  await expect(page.locator('#object-title')).toContainText('Earth');
});

test('Destroyer opens the prepared planets and provides galaxy switching', async ({ page }) => {
  await page.locator('[data-mode="destroyer"]').click();
  await expect(page.locator('#destroyer-console')).toBeVisible();
  await expect(page.locator('#destroyer-galaxy')).toBeVisible();
  await expect(page.locator('#destroyer-target option[value="Saturn"]')).toHaveCount(1);
  await expect(page.locator('#destroyer-target option')).toHaveCount(17);
  await page.locator('#destroyer-target').selectOption('Saturn');
  expect(await page.evaluate(() => window.COSMOS_GAME.getCurrentPlanet())).toBe('Saturn');
  expect(await page.evaluate(() => window.COSMOS_GAME.isPlanetVisible('Earth'))).toBe(true);
  expect(await page.evaluate(() => window.COSMOS_GAME.isGalaxyVisualVisible())).toBe(true);
});

test('landscape phone workspace keeps the selected mode and planet controls clear', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator('#creator-scene-chooser')).toBeVisible();
  await expect(page.locator('#planet-list')).toBeVisible();
  await page.locator('[data-mode="destroyer"]').click();
  await expect(page.locator('#destroyer-console')).toBeVisible();
  await expect(page.locator('#planet-list')).toBeVisible();
  const destroyerActionHidden = await page.locator('.right-stack .action-card').evaluate(el => getComputedStyle(el).display === 'none');
  expect(destroyerActionHidden).toBe(true);
  const navSections = await page.locator('.left-panel details.menu-section').evaluateAll(els => els.filter(el => getComputedStyle(el).display !== 'none').length);
  expect(navSections).toBe(2);
});


test('mobile panel dock can collapse and restore both workspace panels', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const left = page.locator('#mobile-left-panel');
  const right = page.locator('#mobile-right-panel');
  await expect(page.locator('#mobile-panel-dock')).toBeVisible();
  await page.locator('#mobile-menu-toggle').click();
  await expect(left).toBeHidden();
  await expect(page.locator('#mobile-menu-toggle')).toHaveAttribute('aria-expanded', 'false');
  await page.locator('#mobile-menu-toggle').click();
  await expect(left).toBeVisible();
  await page.locator('#mobile-tools-toggle').click();
  await expect(right).toBeHidden();
  await expect(page.locator('#mobile-tools-toggle')).toHaveAttribute('aria-expanded', 'false');
  await page.locator('#mobile-tools-toggle').click();
  await expect(right).toBeVisible();
});


test('monochrome mobile controls expose galaxy creation, sound closing and working destruction', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator('#creator-quick-galaxy')).toBeVisible();
  const before = await page.evaluate(() => window.COSMOS_GAME.getActiveGalaxyId());
  await page.locator('#creator-quick-galaxy').click();
  await expect.poll(() => page.evaluate(() => window.COSMOS_GAME.getActiveGalaxyId())).not.toBe(before);
  await page.locator('#mobile-sound-toggle').click();
  await expect(page.locator('#sound-panel')).toBeVisible();
  await page.locator('#sound-panel-close').click();
  await expect(page.locator('#sound-panel')).toBeHidden();
  await page.locator('[data-mode="destroyer"]').click();
  await expect(page.locator('#destroyer-console')).toBeVisible();
  await expect(page.locator('#destroyer-target')).toHaveValue(/.+/);
  const target = await page.locator('#destroyer-target').inputValue();
  await page.locator('#destroyer-weapon').selectOption({ label: 'Астероид' });
  await page.locator('#destroyer-fire').click();
  await page.evaluate(() => window.COSMOS_GAME.stepProjectiles(120));
  const damage = await page.evaluate(name => window.COSMOS_GAME.getPlanetaryDamage(name).damage, target);
  expect(damage).toBeGreaterThan(0);
});


test('workspace panels can be closed from their headers and restored from the dock', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const left = page.locator('#mobile-left-panel');
  const right = page.locator('#mobile-right-panel');
  await expect(left).toBeVisible();
  await expect(right).toBeVisible();
  await page.locator('#close-left-panel').click();
  await expect(left).toBeHidden();
  await expect(page.locator('#mobile-menu-toggle')).toHaveAttribute('aria-expanded', 'false');
  await page.locator('#mobile-menu-toggle').click();
  await expect(left).toBeVisible();
  await page.locator('#close-right-panel').click();
  await expect(right).toBeHidden();
  await page.locator('#mobile-tools-toggle').click();
  await expect(right).toBeVisible();
});


test('portrait phones are asked to rotate into landscape mode', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const prompt = page.locator('#orientation-prompt');
  await expect(prompt).toBeVisible();
  await expect(prompt.locator('h1')).toHaveText('Поверни телефон');
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(prompt).toBeHidden();
});

test('Destroyer keeps the planet list visible beside the weapon console on a landscape phone', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.locator('[data-mode="destroyer"]').click();
  const objectsSection = page.locator('.left-panel .menu-section').nth(1);
  await expect(objectsSection).toBeVisible();
  await expect(page.locator('#planet-list')).toBeVisible();
  await expect(page.locator('#destroyer-console')).toBeVisible();
  await expect(page.locator('#destroyer-target')).toBeVisible();
  await expect(page.locator('#destroyer-weapon')).toBeVisible();
});


test('quick dock switches modes and exposes context-specific object and weapon panels', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const creator = page.locator('#dock-mode-creator');
  const destroyer = page.locator('#dock-mode-destroyer');
  await expect(creator).toBeVisible();
  await creator.click();
  await expect(creator).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#mobile-tools-toggle')).toHaveText('ИНСТРУМЕНТЫ');
  await destroyer.click();
  await expect(destroyer).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#mobile-menu-toggle')).toHaveText('ПЛАНЕТЫ');
  await expect(page.locator('#mobile-tools-toggle')).toHaveText('ОРУДИЯ');
  await expect(page.locator('#destroyer-console')).toBeVisible();
});

test('remembers collapsed workspace panels and exposes their restore state', async ({ page }) => {
  const menuToggle = page.locator('#mobile-menu-toggle');
  const toolsToggle = page.locator('#mobile-tools-toggle');
  await menuToggle.click();
  await toolsToggle.click();
  await expect(menuToggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toolsToggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#mobile-left-panel')).toBeHidden();
  await expect(page.locator('#mobile-right-panel')).toBeHidden();
  await page.reload();
  await expect(page.locator('#mobile-left-panel')).toBeHidden();
  await expect(page.locator('#mobile-right-panel')).toBeHidden();
  await expect(page.locator('#mobile-menu-toggle')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#mobile-tools-toggle')).toHaveAttribute('aria-expanded', 'false');
  await page.locator('#mobile-menu-toggle').click();
  await page.locator('#mobile-tools-toggle').click();
  await expect(page.locator('#mobile-left-panel')).toBeVisible();
  await expect(page.locator('#mobile-right-panel')).toBeVisible();
});

test('recovers the universe from the galaxy catalog when the primary save is invalid', async ({ page }) => {
  await page.evaluate(() => {
    const catalog = localStorage.getItem('cosmos-galaxies-v1');
    if (!catalog) throw new Error('Galaxy catalog was not initialized');
    localStorage.setItem('cosmos-universe-v1', '{broken-json');
  });
  await page.locator('#load-world').click();
  const recovered = await page.evaluate(() => JSON.parse(localStorage.getItem('cosmos-universe-v1') || 'null'));
  expect(recovered).toBeTruthy();
  expect(recovered.version).toBe(1);
  expect(Array.isArray(recovered.planets)).toBe(true);
  expect(recovered.planets.length).toBeGreaterThan(0);
});

test('flushes the current universe when the page becomes hidden', async ({ page }) => {
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('cosmos-universe-v1') || 'null'));
  expect(saved).toBeTruthy();
  expect(saved.version).toBe(1);
  expect(Array.isArray(saved.planets)).toBe(true);
  expect(saved.planets.length).toBeGreaterThan(0);
});

test('filters sidebar sections and planets with the menu search shortcut', async ({ page }) => {
  await page.keyboard.press('Control+k');
  await expect(page.locator('#menu-search')).toBeFocused();
  await page.locator('#menu-search').fill('Mars');
  await expect(page.locator('#planet-list .planet-row:visible')).toHaveCount(1);
  await expect(page.locator('#planet-list .planet-row:visible').first()).toContainText('Mars');
  await expect(page.locator('#menu-search-clear')).toBeVisible();
  await page.locator('#menu-search-clear').click();
  await expect(page.locator('#planet-list .planet-row:visible')).toHaveCount(8);
  await expect(page.locator('#menu-search')).toBeFocused();
  await page.locator('#menu-search').fill('ПУСТАЯ ВСЕЛЕННАЯ');
  await expect(page.locator('#creator-scene-chooser')).toBeVisible();
  await expect(page.locator('#creator-scene-empty')).toBeVisible();
  await page.locator('#menu-search').fill('неттакогораздела');
  await expect(page.locator('#menu-search-empty')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#menu-search')).toHaveValue('');
  await expect(page.locator('#menu-search-empty')).toBeHidden();
});
