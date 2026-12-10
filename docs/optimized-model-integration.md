# Optimized model integration

Status: **integrated and verified**. The optimized GLBs are already the live files in
`public/models/` and are byte-identical (SHA-256) to `optimized-pilots/`. No re-copy was
needed. Originals are preserved in `backups/original-models-20261210/` (same relative
paths, same filenames).

## Sizes

| Model | Original | Optimized | Reduction |
|---|---:|---:|---:|
| yazhi | 1325.17 MB | 34.95 MB | 97.36% |
| doctor-doom | 446.77 MB | 15.74 MB | 96.48% |
| faceless-mourner | 401.61 MB | 25.12 MB | 93.74% |
| toothless | 216.42 MB | 5.996 MB | 97.23% |
| deadpool | 193.85 MB | 11.76 MB | 93.93% |
| image-creature | 166.10 MB | 5.120 MB | 96.92% |
| spider-man | 156.06 MB | 11.82 MB | 92.42% |
| black-panther | 154.42 MB | 9.100 MB | 94.11% |
| totem-warden | 116.47 MB | 9.258 MB | 92.05% |
| ronin | 92.97 MB | 6.137 MB | 93.40% |
| batman | 48.91 MB | 3.720 MB | 92.39% |
| imaginary-model-1 | 39.01 MB | 4.429 MB | 88.65% |
| **Total** | **3357.76 MB** | **143.16 MB** | **95.74%** |

(Decimal MB. MiB totals: 3202.21 → 136.52.)

## Integrity

- All 24 GLBs (12 optimized + 12 backups) have a valid `glTF` v2 header, a complete JSON
  chunk, a BIN chunk, and a header length equal to the on-disk size.
- All 12 optimized files load through the project's own `GLTFLoader` + `MeshoptDecoder`.
  Textured files (`faceless-mourner`, `totem-warden`) were validated geometry-only in
  Node; the texture failure is a Node DOM limitation (`self`/`Image`), not an asset defect.
- `optimized-pilots/optimization-report.json` vertex/triangle counts match the loaded
  geometry (instance differences account for mirrored/reused nodes).

## Preservation

Compared JSON chunk original vs optimized, all 12 models are identical in:

- node names and `extras.nomad.visible`
- mesh names, `mesh.weights`, and complete `mesh.extras.nomad` (deep equal)
- primitive attribute sets (`POSITION`, `NORMAL`, `COLOR_0`, `COLOR_1`, `TEXCOORD_0`)
- morph target attribute sets and order
- material names, `doubleSided`, roughness/metallic factors, material extensions
- scene roots, animation/skin counts
- `COLOR_0`/`COLOR_1`/`NORMAL`/`POSITION` component types and normalization
- morph `COLOR_0` component types

Only difference: `EXT_meshopt_compression` was added and is listed in
`extensionsRequired`. The only GLTF loader in the app (`src/useProgressiveModel.js`)
already calls `setMeshoptDecoder`, so no loader change is needed.

## Model-specific corrections

Each correction was run against both the original and the optimized asset; results are
identical.

| Model | Correction | Original | Optimized |
|---|---|---|---|
| spider-man | `restoreSpiderManMorphNormals` | 1 mesh | 1 mesh |
| deadpool | `correctDeadpoolDuplicateSurfaces` | 66 | 66 |
| deadpool | `restoreDeadpoolLayerPaint` | 7 meshes | 7 meshes |
| black-panther | `restoreBlackPantherLayerPaint` | 2 meshes | 2 meshes |
| black-panther | `applyBlackPantherSuitMaterials` | 21 materials | 21 materials |
| ronin | `applyRoninEyeSocketAO` | 1 material | 1 material |
| yazhi | 36 anatomy names + `flip_culling` extras | present | present (15 flip-culling meshes) |

Spider-Man still needs its correction: the optimized `Sphere` keeps `weights=[0,1]`, its
two morph `NORMAL` targets are all zero, and the rebuilt target is applied in 121 ms.
Composited paint remains clean: 143,020 black / 319,360 red / 16,887 white vertices,
**0 green- or cyan-dominant**.

## Code changes

None required. `src/useProgressiveModel.js` already supports `EXT_meshopt_compression`.
No source, CSS, loader or viewer files were edited during this asset task.
