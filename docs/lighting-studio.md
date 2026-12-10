# Temporary artist lighting studio

Local Vite development only, on localhost/127.0.0.1/::1. Open any of the 12 models' existing viewers and press **Ctrl + Shift + L**. Production builds do not import the editor. All viewer camera and navigation controls stay available.

Each model starts with its source profile, or its previously saved local preset/draft. Changes preview immediately; browser drafts persist independently per model. **Save model preset** finalizes that model in this browser. **Restore saved**, **Reset to Original** (current source profile), and a 100-step per-viewer **Undo** are available. Clearing browser storage removes browser presets, so export a copy. Closing the panel keeps the current preview.

Material overrides are disabled by default. Explicitly enable roughness or metallic overrides to replace only that PBR channel. Disabling them restores original material references, including Nomad paint and maps. Colors, textures, normals and geometry are never rewritten.

**Export all 12 profiles** downloads a plain model-ID-to-settings JSON object. It contains saved presets plus the source settings for unsaved models; unsaved drafts are excluded.

To validate an export without modifying anything:

```sh
node scripts/apply-lighting-presets.mjs "path/to/lighting-profiles.json" --check
```

To apply it permanently:

```sh
node scripts/apply-lighting-presets.mjs "path/to/lighting-profiles.json"
```

The command validates IDs/fields/ranges, backs up `src/modelLightingPresets.json`, and updates that file. Source overrides are loaded by `modelLightingProfiles.js` in development and future production builds. The command never runs a build or touches `dist`. Wait until Netlify upload completes before any production build.

V2 adds SSAO (on/off, intensity, radius, low/medium/high quality), bloom (on/off, intensity, threshold, radius, optional selective emissive-only mode), per-mesh emissive overrides, real-time per-light shadow maps (quality, softness, intensity, bias), multiple independent directional/point/spot lights with 3D gizmos, exposure, contrast, saturation and background color.

SSAO, bloom and color grading default to off/neutral, so opening a model does not change its existing appearance. SSAO is composited with adjustable strength; bloom can render the full image or only selected emissive meshes. The optional ground contact-shadow opacity is separate from per-light shadow intensity. Environment reflection generation is cached while adjusting exposure, colors or intensities. Exact Nomad appearance still requires manual visual comparison; Nomad's post-processing and lighting are not embedded fully in GLBs.

Saved presets include the V2 post-processing, shadow and emissive fields. `apply-lighting-presets.mjs` validates them and writes only `src/modelLightingPresets.json`; runtime support in `BloomEffects.jsx`, `EmissiveOverrides.jsx` and `ModelViewer.jsx` remains after the temporary editor is removed.

Removal: remove the guarded `LightingStudio` lazy import and its guarded JSX in `ModelViewer.jsx`, then delete `src/dev/LightingStudio.jsx` and its CSS. Keep `modelLightingPresets.json`, schema, runtime lighting/material support and apply script. Permanent profiles survive independently of the editor; browser presets remain in local storage but should be exported/applied before removal.
