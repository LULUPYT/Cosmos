# COSMOS — Universe Simulator

A browser-based 3D universe playground built with Three.js.

## Features

- Creator and Destroyer simulation modes.
- Editable planets, stars, satellites and orbital paths.
- Up to 12 independent saved galaxies.
- Eight procedural galaxy atmospheres.
- Living civilizations with surface settlements, animated beacons, population growth, and deity-contact progression.
- Civilization progress, settlement counts, event history, and modest capped offline population growth persist in each local galaxy save.
- Five city architecture styles, resident movement, technology tiers, and interplanetary trade routes.
- Trade routes deliver supplies and research over time; civilization economies and prosperity persist locally, with offline deliveries capped to eight hours.
- Civilizations can form persistent diplomatic alliances through established trade partners; alliances grant a small research and prosperity bonus and are recorded in event history.
- Technology can also be advanced through dedicated research spending, with tier-specific milestones, prosperity rewards, and persistent progression up to tier five.
- Local save/restore and JSON universe import/export with malformed-file rejection, shared validation for imported and saved planet names, coordinates and colors, safe text rendering for imported names during both initial import and later planet selection, recovery from corrupted galaxy saves, and preservation of zero-valued civilization resources and diplomatic alliances.
- Replaced planet scene objects and removed asteroids release their Three.js geometries, materials, and textures when switching galaxies, resetting, or importing a universe.
- The sidebar remains scrollable on short and tall desktop viewports; keyboard camera shortcuts do not fire while editing text fields.
- Responsive glass-style interface and cinematic intro, with a mobile viewport regression check.
- Keyboard-visible focus indicators and support for the operating system's reduced-motion preference, covered by browser tests.

## Run locally

Requires Node.js 20 or newer.

```bash
npm install
npm run start:test
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173). Three.js and OrbitControls are loaded from jsDelivr, so an internet connection is needed.

## Browser checks

```bash
npx playwright install chromium
npm run test:ci
```

GitHub Actions runs browser smoke tests on pushes and pull requests to `main`.

## Saves and privacy

Universe saves are stored locally in the browser using localStorage. Exported universes are JSON files created on the user's device. This project does not currently include accounts or cloud synchronization.
