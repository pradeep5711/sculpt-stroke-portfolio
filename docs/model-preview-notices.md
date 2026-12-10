# Model preview notices

Visitor-facing warning shown inside the fullscreen 3D viewer for models whose
real-time preview is known to differ from the rendered artwork.

## Files

- `src/modelPreviewNotices.js` — model configuration and the shared notice text.
- `src/ModelPreviewNotice.jsx` — dismissible overlay component.
- `src/ModelPreviewNotice.css` — styling (desktop + mobile).
- `src/App.jsx` — mounts `<ModelPreviewNotice modelId={selected.id}/>` inside the
  viewer overlay only, so the portfolio page and homepage are untouched.

## Enabling or disabling a notice

Edit `modelPreviewNotices` in `src/modelPreviewNotices.js`:

```js
const modelPreviewNotices = {
 deadpool: {enabled: true, label: 'Deadpool', detail: 'Surface and color artifacts.'},
 'black-panther': {enabled: true, label: 'Black Panther', detail: 'Material and color inconsistencies.'},
 'spider-man': {enabled: true, label: 'Spider-Man', detail: 'Web pattern and surface rendering artifacts.'},
}
```

- Set `enabled: false` (or delete the entry) once the issue is fixed and visually
  verified. No component changes are needed.
- Add a new model by using the same `id` as its entry in the `projects` array in
  `src/App.jsx`.
- Approved models (Yaazhi, Ronin, and everything else) are not listed, so they
  never show a notice.

## Behavior

- Rendered outside the WebGL canvas, so loading, orbit/zoom/pan, Lighting Studio
  and surface corrections are unaffected.
- Dismissal is stored in `sessionStorage` under
  `sculpt-stroke-preview-notice-dismissed:<modelId>`, per model, and resets in a
  new browsing session.
- The message text is defined once as `PREVIEW_NOTICE_MESSAGE` and reused, so
  wording stays consistent across models.
