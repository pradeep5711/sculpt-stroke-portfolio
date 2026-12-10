import {useState} from 'react'
import {PREVIEW_NOTICE_MESSAGE, PREVIEW_NOTICE_TITLE, getModelPreviewNotice} from './modelPreviewNotices.js'
import './ModelPreviewNotice.css'

const STORAGE_PREFIX = 'sculpt-stroke-preview-notice-dismissed:'

function readDismissed(modelId) {
 try {
  return sessionStorage.getItem(STORAGE_PREFIX + modelId) === '1'
 } catch {
  return false
 }
}

function storeDismissed(modelId) {
 try {
  sessionStorage.setItem(STORAGE_PREFIX + modelId, '1')
 } catch {
  // Storage can be unavailable in privacy modes; dismissal still works for this view.
 }
}

// Small, dismissible notice shown over affected 3D viewers only. It is a plain
// DOM overlay outside the WebGL canvas, so it never blocks model loading,
// orbit/zoom/pan or the Lighting Studio.
export default function ModelPreviewNotice({modelId}) {
 const notice = getModelPreviewNotice(modelId)
 const [dismissed, setDismissed] = useState(() => Boolean(notice) && readDismissed(modelId))
 if (!notice || dismissed) return null
 const dismiss = () => {
  setDismissed(true)
  storeDismissed(modelId)
 }

 return <aside className="model-preview-notice" aria-label={PREVIEW_NOTICE_TITLE + ' notice'}>
  <span className="model-preview-notice-icon" aria-hidden="true">
   <svg viewBox="0 0 24 24" focusable="false">
    <path d="M12 3.2 21.4 20H2.6Z"/>
    <path d="M12 9.1v4.7"/>
    <circle cx="12" cy="16.6" r="1"/>
   </svg>
  </span>
  <span className="model-preview-notice-text">{PREVIEW_NOTICE_MESSAGE}</span>
  <button
   type="button"
   className="model-preview-notice-close"
   onClick={dismiss}
   aria-label={'Dismiss ' + PREVIEW_NOTICE_TITLE + ' notice'}
  >&times;</button>
 </aside>
}
