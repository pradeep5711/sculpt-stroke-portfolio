# Yaazhi lighting: localhost vs production

## Root cause

Production and localhost render the same build, but they resolved different lighting
profiles:

- `src/modelLightingPresets.json` was committed as `{}`. The hardcoded fallbacks in
  `src/modelLightingProfiles.js` were therefore the only settings production ever used.
- The approved profiles existed only in the developer browser's `localStorage`, under
  `sculpt-stroke-lighting-studio-v1`.
- `src/dev/LightingStudio.jsx` applies those stored presets only when
  `import.meta.env.DEV` is true **and** the hostname is localhost/127.0.0.1. Production
  is not a dev build, so the studio is never loaded and browser storage is never read.

The production bundle confirms this: it has zero occurrences of `localStorage` or
`sculpt-stroke-lighting-studio-v1`, and none of the approved values (`b2a624`,
`8a8160`, `9.25`, ...) appear in it.

## Yaazhi profile comparison

| Setting | Committed fallback (old production) | Approved preset (localhost) |
|---|---|---|
| background | `#101018` | `#000000` |
| exposure | 0.78 | 0.64 |
| environment | 0.28 | 0.26 |
| environmentBlur | 0.06 | 0.06 |
| key | 2.5 (white rect area) | 9.25 (custom `#8a8160` directional) |
| fill / rim | 0.65 / 0.8 | 0.65 / 0.8 |
| ambient | 0.12 | 0.0 |
| accentScale | 1.0 | 0.39 |
| rotation | 0° | 32° |
| contrast | 1.0 | 1.04 |
| shadowIntensity (contact) | 0 | 0.12 |
| SSAO | disabled | disabled |
| bloom | disabled | enabled, 0.24 / threshold 2 / radius 0.72 |
| lights | generated rig | 4 saved lights (`Light 01`–`04`) |

Both sides use ACES tone mapping and the same `RoomEnvironment` reflection map.

## Deployed build

- Deploy `6b1ae37b0a1e37c464bbf419`, published `2026-12-10T17:38:25Z`, 21 s build.
- `/assets/index-FNd1WK4V.js`, `ModelViewer-tovSHdhP.js` and all CSS/three chunks are
  byte-identical (SHA-256) to the local `dist/` build.
- `/models/yazhi.glb` is the optimized asset: 34,949,696 bytes,
  SHA-256 `480C5DF9…6A93`, identical to `public/models/yazhi.glb` and **not** the
  1,325,168,100-byte original backup.

## Original vs optimized GLB

There is no asset-side lighting difference. The optimized GLB has identical node,
mesh, material, morph-target and `extras.nomad` data to the backup; the only change is
`EXT_meshopt_compression`. GLBs contain no lights, animations or skins. Both the live
site and the dev server load the same optimized file with `MeshoptDecoder`.

Note: the dev-only pilot toggle is now stale. Its "original" choice loads
`/models/yazhi.glb` (already optimized) and its "optimized" choice loads
`/__dev-pilots/yazhi.glb` from `optimized-pilots/`, which is byte-identical. The toggle
therefore compares two copies of the same optimized asset.

## Fix applied

The approved `presets` object from browser storage (11 models; the unsaved
`spore-king` draft is excluded) was applied with the project's own exporter:

```
node scripts/apply-lighting-presets.mjs approved-lighting-presets.json
```

- `src/modelLightingPresets.json` now contains the 11 approved profiles (20,720 bytes).
- Previous file backed up to `backups/lighting-presets-2026-12-10T17-49-18-915Z/`.
- Verified `modelLightingProfiles.yazhi` now resolves to the approved values above,
  with all four saved lights, and every preset field matches the export exactly.
- No geometry, original materials, Yaazhi corrections, viewer code or `dist/` were
  modified. Nothing was deployed.

A production build and deploy are still required for the committed presets to reach
Netlify. Until then the live site keeps the fallback profile. The browser still has an
unsaved `spore-king` draft that overrides its saved preset on localhost only; save and
apply it if that draft is the intended final look.
