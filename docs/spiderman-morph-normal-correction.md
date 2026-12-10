# Spider-Man morph-normal correction

Source: `public/models/collection/spider-man.glb` (original preserved, 156,058,764 bytes,
generator `nomad 10`). Runtime correction: `src/spiderManCorrection.js`, called from
`src/ModelViewer.jsx` only when `profileId === 'spider-man'`.

## What the GLB contains

Mesh 0 (`Sphere`, 1,762,869 vertices, 3,525,734 triangles) has two morph targets and
`mesh.weights = [0, 1]`. Target 1 is the finished surface: it carries

- `POSITION` deltas that displace the mesh into the finished sculpt,
- `COLOR_0` deltas (sparse, normalized `SHORT`) that paint the black webbing, eye
  borders and chest emblem,
- `COLOR_1` deltas (roughness/metalness paint),
- an all-zero `NORMAL` target.

The base `NORMAL` attribute describes the **un-displaced** mesh.

## Measured defect

Recomputing area-weighted smooth normals from the geometry confirms the base normals
are internally consistent:

| Geometry evaluated | Base normals vs recomputed |
|---|---|
| Base pose | 0.46° mean error (painted regions), 4.8° elsewhere |
| Fully-weighted target 1 (what the app draws) | **28.3° mean / 120.4° max** on painted regions |

So Three.js moves every vertex onto the finished detail but shades it with normals from
the smooth base shape. The error is concentrated on the raised paint (317,046 strictly
black vertices), which is exactly where the specular response breaks up: webbing, eye
borders, emblem. The separate `Tube`/`Eye` meshes were checked too: normals are unit
length, consistent with their triangle winding (mean dot 0.997–0.9998), no zero normals,
no degenerate triangles, and no byte-identical duplicate instances.

## Correction

`restoreSpiderManMorphNormals(object, cloneGeometry)`:

1. Evaluates the surface Three.js will draw from the active position targets.
2. Recomputes area-weighted smooth normals of that surface (the same convention the
   exporter used for the base normals).
3. Solves the missing morph-normal target so Three's evaluation
   `base * baseInfluence + Σ(weight × target)` lands exactly on the recomputed normals.
   Authored normal targets are never overwritten.
4. Wraps the geometry in a cloned `BufferGeometry` that **shares** the original
   position/color/color_1/index arrays and copies the morph-attribute list.

Nothing else changes: no GLB rewrite, no color edit, no material, roughness, metalness,
lighting, post-processing or preset change. Other models are untouched. The correction
runs once per load and takes ~220–260 ms in Node on the real 1.76M-vertex mesh; peak
temporary memory is two `Float32Array(count * 3)` buffers (~42 MB).

`COLOR_1` morph paint is deliberately left alone: Three.js does not evaluate
`morphAttributes.color_1`, so the exported base roughness/metalness remain in use. That
is the pre-existing viewer behaviour and is not part of this correction.

## Verification

Executed against the geometry produced by the project's own `GLTFLoader`:

- Draining `WEBGL_morph` inputs: `GLTFLoader`'s `morphAttributes.color[1]` matches an
  independent spec-compliant decoder on **all 1,762,869 vertices** (0 mismatches).
- Composited `COLOR_0` classification: 317,046 black / 1,301,504 red / 34,454 white,
  with **0 green-dominant and 0 cyan-dominant vertices**; every morph `COLOR_0` delta is
  ≤ 0 on G and B. The coloured speckle seen in early diagnostics came from an offline
  decoder that read the sparse `SHORT` values with a 1-byte stride, not from the asset.
- After the correction, the shader-evaluated normal (`base + Σ weight × delta`) matches
  the independent recomputation to **0.000°** (mean and max), with no invalid normals.
- `npx oxlint src/spiderManCorrection.js src/ModelViewer.jsx` reports only the existing
  `react(immutability)` warnings in `ModelViewer.jsx`; `npm run build` succeeds.

## Measured impact

For the 371,890 vertices whose active-layer `COLOR_0` alpha ≥ 0.5 (the painted webbing,
eye borders and emblem), comparing the old shader normal with the corrected one:

| Statistic | Angle |
|---|---|
| mean | 30.7° |
| median (p50) | 27.8° |
| p90 | 60.3° |
| p99 | 82.2° |
| max | 120.4° |
| vertices > 30° | 173,914 (46.8%) |

An offline area-weighted PBR rasteriser (smooth normals, GGX, neutral white lights) that
rendered the same head and chest with the stale vs. corrected normals showed a mean
difference of ~4/255 per channel, concentrated exactly on the raised webbing, eye frames
and emblem. That renderer hard-codes a dielectric `F0`, so it is directional evidence for
the normal fix, not a faithful reproduction of the app's metalness response.

## Still required

No browser/GPU screenshot verification was performed in this change. The correction is
verified at the data and shader-math level; the final visual check of the webbing, eye
borders and emblem in the running viewer still needs to be done by a human.
