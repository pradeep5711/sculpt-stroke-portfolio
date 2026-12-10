import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer'

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready])

const COMPONENT_TYPED_ARRAY = {
  5120: Int8Array,
  5121: Uint8Array,
  5122: Int16Array,
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array,
}
const TYPE_COMPS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }

function readGlb(filePath) {
  const buf = fs.readFileSync(filePath)
  const jsonLen = buf.readUInt32LE(12)
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'))
  const bin = buf.subarray(28 + jsonLen)
  return { size: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex'), json, bin }
}

function readAccessorArray(json, bin, accId) {
  const acc = json.accessors[accId]
  const bv = json.bufferViews[acc.bufferView]
  const Typed = COMPONENT_TYPED_ARRAY[acc.componentType]
  const comps = TYPE_COMPS[acc.type]
  const elemSize = Typed.BYTES_PER_ELEMENT
  const stride = bv.byteStride || comps * elemSize
  const base = (bv.byteOffset || 0) + (acc.byteOffset || 0)
  const dst = new Typed(acc.count * comps)
  for (let i = 0; i < acc.count; i++) {
    const srcOff = base + i * stride
    const view = new Typed(bin.buffer, bin.byteOffset + srcOff, comps)
    dst.set(view, i * comps)
  }
  return { acc, data: dst, comps }
}

function writeGlb(json, binChunks, outPath) {
  let binLen = 0
  const aligned = []
  for (const chunk of binChunks) {
    const pad = (4 - (chunk.length % 4)) % 4
    aligned.push(chunk)
    if (pad) aligned.push(Buffer.alloc(pad))
    binLen += chunk.length + pad
  }
  json.buffers[0].byteLength = binLen
  const jsonBytes = Buffer.from(JSON.stringify(json))
  const jsonPad = (4 - (jsonBytes.length % 4)) % 4
  const jsonChunk = jsonPad ? Buffer.concat([jsonBytes, Buffer.alloc(jsonPad, 0x20)]) : jsonBytes
  const binChunk = Buffer.concat(aligned)

  const header = Buffer.alloc(20)
  header.write('glTF', 0, 4, 'ascii')
  header.writeUInt32LE(2, 4)
  header.writeUInt32LE(20 + jsonChunk.length + 8 + binChunk.length, 8)
  header.writeUInt32LE(jsonChunk.length, 12)
  header.writeUInt32LE(0x4E4F534A, 16)

  const binHeader = Buffer.alloc(8)
  binHeader.writeUInt32LE(binChunk.length, 0)
  binHeader.writeUInt32LE(0x004E4942, 4)

  fs.mkdirSync(path.dirname(outPath), { recursive: true })
  fs.writeFileSync(outPath, Buffer.concat([header, jsonChunk, binHeader, binChunk]))
  return fs.statSync(outPath).size
}

function computeTargetTriangles(meshName, tris, hasMorphs) {
  if (hasMorphs) {
    // Keep tighter error / gentler reduction on morph-targeted meshes
    if (tris <= 50_000) return tris
    return Math.min(250_000, Math.max(40_000, Math.round(tris * 0.35)))
  }
  if (tris <= 15_000) return tris
  if (/^(Box 1|Mesh|front leg|back leg|ear|paw)/i.test(meshName)) {
    // Hero anatomy keeps higher resolution
    return Math.min(350_000, Math.max(120_000, Math.round(tris * 0.35)))
  }
  if (tris <= 150_000) return Math.max(15_000, Math.round(tris * 0.45))
  return Math.min(180_000, Math.max(50_000, Math.round(tris * 0.10)))
}

function buildAttributeBlock(attrs, json, primAttrs) {
  const names = Object.keys(attrs).filter(k => k !== 'POSITION')
  const count = attrs.POSITION.length / 3
  const widths = names.map(s => TYPE_COMPS[json.accessors[primAttrs[s]].type])
  const totalStride = widths.reduce((a, b) => a + b, 0)
  const values = new Float32Array(count * totalStride)
  const weights = []
  for (let k = 0; k < names.length; k++) {
    const s = names[k]
    const w = s.startsWith('COLOR') ? 1.0 : s === 'NORMAL' ? 0.5 : 0.1
    for (let c = 0; c < widths[k]; c++) weights.push(w)
  }
  for (let i = 0; i < count; i++) {
    let o = i * totalStride
    for (let k = 0; k < names.length; k++) {
      const s = names[k]
      const arr = attrs[s]
      const meta = json.accessors[primAttrs[s]]
      const div = meta.normalized ? (meta.componentType === 5121 ? 255 : meta.componentType === 5123 ? 65535 : 1) : 1
      const w = widths[k]
      for (let c = 0; c < w; c++) values[o++] = arr[i * w + c] / div
    }
  }
  return { values, weights, totalStride }
}

const inputPath = process.argv[2] || 'f:/sculpt-stroke-portfolio/public/models/yazhi.glb'
const outputPath = process.argv[3] || 'f:/sculpt-stroke-portfolio/optimized-pilots/yazhi.glb'

console.log('Reading:', inputPath)
const { size: origBytes, sha256: origSha, json, bin } = readGlb(inputPath)
const dst = structuredClone(json)
dst.accessors = []
dst.bufferViews = []
dst.buffers = [{ byteLength: 0 }]

const binChunks = []
let encodedOffset = 0
let decodedOffset = 0
let origTrisTotal = 0
let optTrisTotal = 0
let origVertsTotal = 0
let optVertsTotal = 0
let maxSimpErr = 0

// Copy any embedded images first (uncompressed bufferViews)
if (json.images?.length) {
  for (const img of dst.images) {
    if (img.bufferView !== undefined) {
      const srcBv = json.bufferViews[img.bufferView]
      const raw = Buffer.from(bin.subarray(srcBv.byteOffset || 0, (srcBv.byteOffset || 0) + srcBv.byteLength))
      const newBv = { buffer: 0, byteOffset: encodedOffset, byteLength: raw.length }
      dst.bufferViews.push(newBv)
      img.bufferView = dst.bufferViews.length - 1
      binChunks.push(raw)
      encodedOffset += raw.length + ((4 - (raw.length % 4)) % 4)
    }
  }
}

function encodeMeshoptBuffer(typedArray, meta, mode, filter = 'NONE', filterBits = 16) {
  const comps = TYPE_COMPS[meta.type]
  const stride = comps * typedArray.BYTES_PER_ELEMENT
  let payload
  if (filter === 'EXPONENTIAL') {
    const filtered = MeshoptEncoder.encodeFilterExp(typedArray, meta.count, stride, filterBits, 'SharedComponent')
    payload = MeshoptEncoder.encodeGltfBuffer(filtered, meta.count, stride, mode)
  } else {
    const rawBytes = new Uint8Array(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength)
    payload = MeshoptEncoder.encodeGltfBuffer(rawBytes, meta.count, stride, mode)
  }

  // Verify round-trip decode for lossless buffers
  if (filter === 'NONE') {
    const check = new Uint8Array(meta.count * stride)
    MeshoptDecoder.decodeGltfBuffer(check, meta.count, stride, payload, mode, filter)
    if (mode === 'TRIANGLES') {
      const origArr = typedArray
      const decArr = new typedArray.constructor(check.buffer)
      for (let t = 0; t < meta.count; t += 3) {
        const a0 = origArr[t], a1 = origArr[t + 1], a2 = origArr[t + 2]
        const b0 = decArr[t], b1 = decArr[t + 1], b2 = decArr[t + 2]
        const sameWinding =
          (a0 === b0 && a1 === b1 && a2 === b2) ||
          (a0 === b1 && a1 === b2 && a2 === b0) ||
          (a0 === b2 && a1 === b0 && a2 === b1)
        if (!sameWinding) throw new Error('Meshopt TRIANGLES round-trip mismatch')
      }
    } else {
      const origBytesView = new Uint8Array(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength)
      if (!Buffer.from(check).equals(Buffer.from(origBytesView))) {
        throw new Error(`Meshopt lossless round-trip mismatch (${mode})`)
      }
    }
  }

  const bv = {
    buffer: 1,
    byteOffset: decodedOffset,
    byteLength: meta.count * stride,
    ...(mode === 'ATTRIBUTES' ? { byteStride: stride } : {}),
    target: mode === 'ATTRIBUTES' ? 34962 : 34963,
    extensions: {
      EXT_meshopt_compression: {
        buffer: 0,
        byteOffset: encodedOffset,
        byteLength: payload.length,
        byteStride: stride,
        count: meta.count,
        mode,
        filter,
      },
    },
  }
  dst.bufferViews.push(bv)
  const chunk = Buffer.from(payload)
  binChunks.push(chunk)
  encodedOffset += chunk.length + ((4 - (chunk.length % 4)) % 4)
  decodedOffset += meta.count * stride
  dst.accessors.push({ ...meta, bufferView: dst.bufferViews.length - 1, byteOffset: 0 })
  return dst.accessors.length - 1
}

const nodeNamesByMesh = new Map()
for (const n of json.nodes || []) {
  if (n.mesh !== undefined && !nodeNamesByMesh.has(n.mesh)) nodeNamesByMesh.set(n.mesh, n.name?.trim() || '')
}

for (let mi = 0; mi < json.meshes.length; mi++) {
  const srcMesh = json.meshes[mi]
  const dstMesh = dst.meshes[mi]
  const meshName = srcMesh.name?.trim() || nodeNamesByMesh.get(mi) || ''
  for (let pi = 0; pi < srcMesh.primitives.length; pi++) {
    const sp = srcMesh.primitives[pi]
    const dp = dstMesh.primitives[pi]
    const attrs = {}
    for (const [k, accId] of Object.entries(sp.attributes)) {
      attrs[k] = readAccessorArray(json, bin, accId).data
    }
    let indices = new Uint32Array(readAccessorArray(json, bin, sp.indices).data)
    let count = json.accessors[sp.attributes.POSITION].count
    const origTris = indices.length / 3
    origTrisTotal += origTris
    origVertsTotal += count

    const targetTris = computeTargetTriangles(meshName, origTris, Boolean(sp.targets?.length))
    if (targetTris < origTris) {
      const { values, weights, totalStride } = buildAttributeBlock(attrs, json, sp.attributes)
      const errCeiling = origTris > 400_000 ? 0.0008 : 0.0004
      const [simpIndices, err] = MeshoptSimplifier.simplifyWithAttributes(
        indices,
        attrs.POSITION,
        3,
        values,
        totalStride,
        weights,
        null,
        targetTris * 3,
        errCeiling,
        ['LockBorder'],
      )
      maxSimpErr = Math.max(maxSimpErr, err)
      indices = simpIndices

      const remap = new Int32Array(count).fill(-1)
      const used = []
      for (let i = 0; i < indices.length; i++) {
        const old = indices[i]
        if (remap[old] < 0) {
          remap[old] = used.length
          used.push(old)
        }
        indices[i] = remap[old]
      }
      for (const [s, arr] of Object.entries(attrs)) {
        const w = TYPE_COMPS[json.accessors[sp.attributes[s]].type]
        const next = new arr.constructor(used.length * w)
        for (let i = 0; i < used.length; i++) {
          const old = used[i]
          next.set(arr.subarray(old * w, (old + 1) * w), i * w)
        }
        attrs[s] = next
      }
      count = used.length
    }

    // Reorder triangles + vertices for cache & compression efficiency
    const [vertRemap, uniqueVerts] = MeshoptEncoder.reorderMesh(indices, true, true)
    for (const [s, arr] of Object.entries(attrs)) {
      const w = TYPE_COMPS[json.accessors[sp.attributes[s]].type]
      const next = new arr.constructor(uniqueVerts * w)
      for (let i = 0; i < vertRemap.length; i++) {
        const dstIdx = vertRemap[i]
        if (dstIdx < uniqueVerts) next.set(arr.subarray(i * w, (i + 1) * w), dstIdx * w)
      }
      attrs[s] = next
    }
    count = uniqueVerts

    optTrisTotal += indices.length / 3
    optVertsTotal += count

    dp.attributes = {}
    for (const [s, arr] of Object.entries(attrs)) {
      const origAcc = json.accessors[sp.attributes[s]]
      const meta = { ...origAcc, count }
      delete meta.min
      delete meta.max
      if (s === 'POSITION') {
        let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
        for (let i = 0; i < count; i++) {
          for (let d = 0; d < 3; d++) {
            const v = arr[i * 3 + d]
            if (v < min[d]) min[d] = v
            if (v > max[d]) max[d] = v
          }
        }
        meta.min = min
        meta.max = max
      }
      if (s === 'POSITION') {
        dp.attributes[s] = encodeMeshoptBuffer(arr, meta, 'ATTRIBUTES', 'EXPONENTIAL', 15)
      } else if (s === 'NORMAL') {
        dp.attributes[s] = encodeMeshoptBuffer(arr, meta, 'ATTRIBUTES', 'EXPONENTIAL', 10)
      } else if (s.startsWith('TEXCOORD')) {
        dp.attributes[s] = encodeMeshoptBuffer(arr, meta, 'ATTRIBUTES', 'EXPONENTIAL', 12)
      } else {
        dp.attributes[s] = encodeMeshoptBuffer(arr, meta, 'ATTRIBUTES', 'NONE')
      }
    }

    const useU16 = count <= 65535
    const indexArr = useU16 ? new Uint16Array(indices) : new Uint32Array(indices)
    dp.indices = encodeMeshoptBuffer(
      indexArr,
      { componentType: useU16 ? 5123 : 5125, count: indexArr.length, type: 'SCALAR' },
      'TRIANGLES',
      'NONE',
    )
  }
  if ((mi + 1) % 40 === 0 || mi === json.meshes.length - 1) {
    console.log(`Processed mesh ${mi + 1}/${json.meshes.length}...`)
  }
}

dst.buffers.push({
  byteLength: decodedOffset,
  extensions: { EXT_meshopt_compression: { fallback: true } },
})
dst.extensionsUsed = [...new Set([...(json.extensionsUsed || []), 'EXT_meshopt_compression'])]
dst.extensionsRequired = [...new Set([...(json.extensionsRequired || []), 'EXT_meshopt_compression'])]

const optBytes = writeGlb(dst, binChunks, outputPath)
console.log('\n=== YAAZHI PILOT OPTIMIZATION REPORT ===')
console.log({
  origMB: +(origBytes / 1e6).toFixed(2),
  optMB: +(optBytes / 1e6).toFixed(2),
  reductionPct: +(100 * (1 - optBytes / origBytes)).toFixed(2),
  origTris: origTrisTotal,
  optTris: optTrisTotal,
  triReductionPct: +(100 * (1 - optTrisTotal / origTrisTotal)).toFixed(2),
  origVerts: origVertsTotal,
  optVerts: optVertsTotal,
  maxSimplifierRelativeError: +maxSimpErr.toFixed(6),
  origSha256: origSha,
  outputPath,
})
