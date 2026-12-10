import manifest from './responsiveImageManifest.json'
import { assetUrl } from './assetUrl.js'

// Card media inside the shared carousel layouts.
export const CARD_SIZES = '(max-width: 700px) 86vw, (max-width: 1100px) 48vw, 460px'
// Recruiter-grid cards and the digital drawing archive grid.
export const GRID_SIZES = '(max-width: 700px) 92vw, (max-width: 1100px) 46vw, 340px'

function canonical(src) {
 if (!src) return ''
 let clean = src.split(/[?#]/)[0]
 const base = import.meta.env.BASE_URL || '/'
 const prefix = base.endsWith('/') ? base : `${base}/`
 if (prefix !== '/' && clean.startsWith(prefix)) {
  clean = `/${clean.slice(prefix.length)}`
 }
 try {
  return decodeURI(clean)
 } catch {
  return clean
 }
}

export function responsiveVariant(src) {
 if (!src) return null
 return manifest[canonical(src)] || null
}

/**
 * Returns srcset/sizes (plus intrinsic dimensions for CLS) when content-hashed
 * WebP variants exist for this preview. Returns an empty object otherwise so the
 * original image keeps working unchanged.
 */
export function imageAttrs(src, sizes = CARD_SIZES, dimensions = true) {
 const entry = responsiveVariant(src)
 if (!entry?.variants) return {}
 const widths = Object.keys(entry.variants)
  .map(Number)
  .filter(Number.isFinite)
  .sort((a, b) => a - b)
 if (!widths.length) return {}
 const attrs = {
  srcSet: widths.map((width) => `${assetUrl(entry.variants[width])} ${width}w`).join(', '),
  sizes,
 }
 if (dimensions) {
  attrs.width = entry.w
  attrs.height = entry.h
 }
 return attrs
}
