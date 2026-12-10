// Visitor-facing notice shown on all real-time 3D model previews by default.
// Per-model entries can explicitly set `enabled: false` if ever needed.
export const PREVIEW_NOTICE_TITLE = 'Limited 3D preview'
export const PREVIEW_NOTICE_MESSAGE =
 'Limited 3D preview — View original renders for the full experience.'

const DEFAULT_MODEL_PREVIEW_NOTICE = {enabled: true}

const modelPreviewNotices = {}

export function getModelPreviewNotice(modelId) {
 const notice = modelId && Object.hasOwn(modelPreviewNotices, modelId)
  ? modelPreviewNotices[modelId]
  : DEFAULT_MODEL_PREVIEW_NOTICE
 return notice?.enabled ? notice : null
}
