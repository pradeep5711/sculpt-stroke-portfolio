# Deadpool diagnostic viewing modes (development only)

These controls exist only while `import.meta.env.DEV` is true. The production
build excludes the panel and the runtime diagnostic controller. The source GLB
in `public/models/collection/deadpool.glb` is never written.

## Opening the panel

1. Run `npm run dev`.
2. Open the Deadpool model in the viewer.
3. The **Deadpool Diagnostics** panel appears at the lower left. Use the
   buttons to switch render modes.
4. Press `Ctrl+Shift+D` or the **Hide/Open** button to collapse it.
5. The panel applies only when the resolved lighting profile is `deadpool`.

## Modes

| Mode | What it shows | How to read it |
|---|---|---|
| **Original GLB materials** | `GLTFLoader` materials only. No Nomad COLOR_1 shader, no studio roughness/metalness overrides. | If the cyan-white pixels remain, they are not caused by the Nomad COLOR_1 layer-paint shader or Manual Lighting Studio overrides. |
| **Unlit COLOR_0 vertex colors** | `MeshBasicMaterial` with raw `COLOR_0`, no lights, environment, fog or tone mapping. | If cyan-white patches appear here, inspect the source vertex paint. If the model looks clean here, the cause is in lighting/material response rather than color data. |
| **Neutral matte clay** | Matte `#b8b2a8` standard material with no `COLOR_0`/`COLOR_1`. | If artifacts remain on flat clay, they are geometric (normals, coincident surfaces, depth) rather than color or metallic paint. If they disappear, they are color/material driven. |
| **Current Nomad-compatible mode** | The active viewer pipeline: Nomad smooth normals, COLOR_1 layer paint and Manual Lighting Studio overrides. | Compare against the three modes above to identify which stage introduces the artifact. |
| **Individual costume mesh isolation** | Dropdown, **Prev/Next** and **Show all**. Only the selected visible mesh is rendered. | Isolate the mesh carrying the artifact. Record its node index and name from the metadata block. |

The metadata block reports node index, mesh name, COLOR_0/COLOR_1/NORMAL
availability, source material type/name, source roughness and metalness, vertex
and triangle counts, and morph-target count.

## Important notes

- Every Deadpool primitive omits `NORMAL`. All diagnostic modes keep the
  viewer-generated smooth normals; only the material pipeline changes. The
  original GLB file is not altered.
- Confirmed runtime corrections (duplicate-surface suppression, adaptive
  clipping and COLOR_1 layer paint) remain active. This panel does not repeat
  those audits.
- Switching isolation no longer resets materials, so Manual Lighting Studio
  overrides survive while moving between meshes.
- These controls are temporary development instrumentation, not a permanent
  surface correction.

## Files

- `src/ModelViewer.jsx` - diagnostic state, mesh metadata, dev-only wiring
- `src/dev/DeadpoolDiagnostics.jsx` - mode buttons and isolation controls
- `src/dev/DeadpoolDiagnostics.css` - panel styling
- `src/dev/DeadpoolDiagnosticController.jsx` - dev-only material/geometry/visibility switching
