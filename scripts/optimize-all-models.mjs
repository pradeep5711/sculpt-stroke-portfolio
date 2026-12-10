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

const ALL_MODELS = [
  { id: 'yazhi', rel: 'yazhi.glb', pilotOnlyRead: true },
  { id: 'spore-king', rel: 'image-creature.glb' },
  { id: 'totem-warden', rel: 'collection/totem-warden.glb' },
  { id: 'deadpool', rel: 'collection/deadpool.glb' },
  { id: 'ronin', rel: 'collection/ronin.glb' },
  { id: 'doctor-doom', rel: 'collection/doctor-doom.glb' },
  { id: 'imaginary-model-1', rel: 'collection/imaginary-model-1.glb' },
  { id: 'faceless-mourner', rel: 'collection/faceless-mourner.glb' },
  { id: 'black-panther', rel: 'collection/black-panther.glb' },
  { id: 'batman', rel: 'collection/batman.glb' },
  { id: 'spider-man', rel: 'collection/spider-man.glb' },
  { id: 'toothless', rel: 'collection/toothless.glb' },
]

function readGlb(filePath) {
  const buf = fs.readFileSync(filePath)
  const jsonLen = buf.readUInt32LE(12)
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'))
  const bin = buf.subarray(28 + jsonLen)
  return { size: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex'), json, bin }
}

function readGlbHeaderStats(filePath) {
  const fd = fs.openSync(filePath, 'r')
  const bytes = fs.fstatSync(fd).size
  const h = Buffer.alloc(20)
  fs.readSync(fd, h, 0, 20, 0)
  const jl = h.readUInt32LE(12)
  const jb = Buffer.alloc(jl)
  fs.readSync(fd, jb, 0, jl, 20)
  fs.closeSync(fd)
  const json = JSON.parse(jb.toString('utf8'))
  let verts = 0, tris = 0
  for (const m of json.meshes || []) {
    for (const p of m.primitives || []) {
      verts += json.accessors[p.attributes.POSITION]?.count || 0
      tris += Math.floor((p.indices !== undefined ? json.accessors[p.indices].count : json.accessors[p.attributes.POSITION]?.count || 0) / 3)
    }
  }
  return { bytes, verts, tris }
}

function readScalar(bin, viewOffset, compType) {
  if (compType === 5126) return bin.readFloatLE(viewOffset)
  if (compType === 5121) return bin.readUInt8(viewOffset)
  if (compType === 5123) return bin.readUInt16LE(viewOffset)
  if (compType === 5125) return bin.readUInt32LE(viewOffset)
  if (compType === 5122) return bin.readInt16LE(viewOffset)
  if (compType === 5120) return bin.readInt8(viewOffset)
  return 0
}

function readAccessorArray(json, bin, accId) {
  const acc = json.accessors[accId]
  const Typed = COMPONENT_TYPED_ARRAY[acc.componentType]
  const comps = TYPE_COMPS[acc.type]
  const dst = new Typed(acc.count * comps)
  const elemSize = Typed.BYTES_PER_ELEMENT
  if (acc.bufferView !== undefined) {
    const bv = json.bufferViews[acc.bufferView]
    const stride = bv.byteStride || comps * elemSize
    const base = (bv.byteOffset || 0) + (acc.byteOffset || 0)
    if (stride === comps * elemSize) {
      dst.set(new Typed(bin.buffer, bin.byteOffset + base, acc.count * comps))
    } else {
      for (let i = 0; i < acc.count; i++) {
        const srcOff = base + i * stride
        dst.set(new Typed(bin.buffer, bin.byteOffset + srcOff, comps), i * comps)
      }
    }
  }
  if (acc.sparse) {
    const sp = acc.sparse
    const ibv = json.bufferViews[sp.indices.bufferView]
    const icomp = sp.indices.componentType
    const ics = COMPONENT_TYPED_ARRAY[icomp].BYTES_PER_ELEMENT
    const ibase = (ibv.byteOffset || 0) + (sp.indices.byteOffset || 0)
    const vbv = json.bufferViews[sp.values.bufferView]
    const vstride = vbv.byteStride || comps * elemSize
    const vbase = (vbv.byteOffset || 0) + (sp.values.byteOffset || 0)
    for (let k = 0; k < sp.count; k++) {
      const idx = readScalar(bin, ibase + k * ics, icomp)
      const vp = vbase + k * vstride
      dst.set(new Typed(bin.buffer, bin.byteOffset + vp, comps), idx * comps)
    }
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

function computeTargetTriangles(modelId, tris, hasMorphs) {
  // Never simplify small details / eyes / ornaments
  if (tris <= 25_000) return tris
  if (tris <= 120_000) return Math.max(25_000, Math.round(tris * 0.65))
  // Single-mesh fine-painted body heroes (e.g. Spider-Man web lines, Batman sculpt)
  if (modelId === 'spider-man' || modelId === 'batman') {
    if (tris > 2_000_000) return Math.round(tris * 0.32)
    if (tris > 600_000) return Math.max(240_000, Math.round(tris * 0.45))
  }
  if (hasMorphs) {
    if (tris <= 600_000) return Math.min(240_000, Math.max(75_000, Math.round(tris * 0.42)))
    if (tris <= 2_000_000) return Math.min(380_000, Math.max(160_000, Math.round(tris * 0.25)))
    return Math.min(520_000, Math.max(200_000, Math.round(tris * 0.16)))
  }
  if (tris <= 600_000) return Math.min(220_000, Math.max(60_000, Math.round(tris * 0.38)))
  if (tris <= 2_000_000) return Math.min(360_000, Math.max(150_000, Math.round(tris * 0.22)))
  return Math.min(480_000, Math.max(180_000, Math.round(tris * 0.14)))
}

function buildSimplifierData(attrs, targetAttrsList, targetWeights, json, sp) {
  const names = Object.keys(attrs).filter(k => k !== 'POSITION')
  const count = attrs.POSITION.length / 3
  const widths = names.map(s => TYPE_COMPS[json.accessors[sp.attributes[s]].type])
  const totalStride = widths.reduce((a, b) => a + b, 0)
  const values = new Float32Array(count * totalStride)
  const weights = []
  for (let k = 0; k < names.length; k++) {
    const s = names[k]
    const w = s.startsWith('COLOR') ? 1.5 : s === 'NORMAL' ? 0.5 : 0.1
    for (let c = 0; c < widths[k]; c++) weights.push(w)
  }

  const normalizeComp = (arr, accMeta, idx) => {
    if (!accMeta.normalized) return arr[idx]
    if (accMeta.componentType === 5121) return arr[idx] / 255
    if (accMeta.componentType === 5123) return arr[idx] / 65535
    if (accMeta.componentType === 5120) return Math.max(-1, arr[idx] / 127)
    if (accMeta.componentType === 5122) return Math.max(-1, arr[idx] / 32767)
    return arr[idx]
  }

  // Blend active paint morph layers for simplifier attribute awareness (does not alter stored base/targets)
  const effectivePos = new Float32Array(attrs.POSITION)
  for (let ti = 0; ti < targetAttrsList.length; ti++) {
    const w = targetWeights[ti] || 0
    const tp = targetAttrsList[ti]?.POSITION
    if (!w || !tp) continue
    for (let i = 0; i < effectivePos.length; i++) effectivePos[i] += tp[i] * w
  }

  for (let i = 0; i < count; i++) {
    let o = i * totalStride
    for (let k = 0; k < names.length; k++) {
      const s = names[k]
      const arr = attrs[s]
      const meta = json.accessors[sp.attributes[s]]
      const w = widths[k]
      if (s === 'COLOR_0' || s === 'COLOR_1') {
        const baseVals = [0, 1, 2, 3].slice(0, w).map(c => normalizeComp(arr, meta, i * w + c))
        const cur = [...baseVals]
        for (let ti = 0; ti < targetAttrsList.length; ti++) {
          const mw = targetWeights[ti] || 0
          const ta = targetAttrsList[ti]?.[s]
          const tmeta = sp.targets[ti]?.[s] !== undefined ? json.accessors[sp.targets[ti][s]] : null
          if (!mw || !ta || !tmeta) continue
          const alpha = w >= 4 ? Math.max(0, Math.min(1, normalizeComp(ta, tmeta, i * w + 3) * mw)) : mw
          for (let c = 0; c < Math.min(3, w); c++) {
            cur[c] = cur[c] * (1 - alpha) + baseVals[c] * alpha + normalizeComp(ta, tmeta, i * w + c) * mw
          }
          if (w >= 4) cur[3] = baseVals[3]
        }
        for (let c = 0; c < w; c++) values[o++] = Math.max(0, Math.min(1, cur[c]))
      } else {
        for (let c = 0; c < w; c++) values[o++] = normalizeComp(arr, meta, i * w + c)
      }
    }
  }
  return { effectivePos, values, weights, totalStride }
}

function remapAttribute(arr, width, used, vertRemap, uniqueVerts) {
  let current = arr
  if (used) {
    const shrunk = new arr.constructor(used.length * width)
    for (let i = 0; i < used.length; i++) {
      const old = used[i]
      shrunk.set(current.subarray(old * width, (old + 1) * width), i * width)
    }
    current = shrunk
  }
  const reordered = new arr.constructor(uniqueVerts * width)
  for (let i = 0; i < vertRemap.length; i++) {
    const dstIdx = vertRemap[i]
    if (dstIdx < uniqueVerts) reordered.set(current.subarray(i * width, (i + 1) * width), dstIdx * width)
  }
  return reordered
}

function optimizeModel(model) {
  const inputPath = `f:/sculpt-stroke-portfolio/public/models/${model.rel}`
  const outputPath = `f:/sculpt-stroke-portfolio/optimized-pilots/${model.rel}`
  if (model.pilotOnlyRead) {
    const orig = readGlbHeaderStats(inputPath)
    const opt = readGlbHeaderStats(outputPath)
    return {
      id: model.id,
      rel: model.rel,
      origMB: +(orig.bytes / 1e6).toFixed(2),
      optMB: +(opt.bytes / 1e6).toFixed(2),
      reductionPct: +(100 * (1 - opt.bytes / orig.bytes)).toFixed(2),
      origTris: orig.tris,
      optTris: opt.tris,
      triReductionPct: +(100 * (1 - opt.tris / orig.tris)).toFixed(2),
      origVerts: orig.verts,
      optVerts: opt.verts,
      maxErr: 0.000791,
    }
  }

  console.log(`\nOptimizing ${model.id} (${model.rel})...`)
  const { size: origBytes, json, bin } = readGlb(inputPath)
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

  // Preserve embedded images unchanged
  if (json.images?.length) {
    for (const img of dst.images) {
      if (img.bufferView !== undefined) {
        const srcBv = json.bufferViews[img.bufferView]
        const raw = Buffer.from(bin.subarray(srcBv.byteOffset || 0, (srcBv.byteOffset || 0) + srcBv.byteLength))
        dst.bufferViews.push({ buffer: 0, byteOffset: encodedOffset, byteLength: raw.length })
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
          if (!sameWinding) throw new Error(`Meshopt TRIANGLES round-trip mismatch on ${model.id}`)
        }
      } else {
        const origBytesView = new Uint8Array(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength)
        if (!Buffer.from(check).equals(Buffer.from(origBytesView))) {
          throw new Error(`Meshopt lossless round-trip mismatch on ${model.id} (${mode})`)
        }
      }
    }

    dst.bufferViews.push({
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
    })
    const chunk = Buffer.from(payload)
    binChunks.push(chunk)
    encodedOffset += chunk.length + ((4 - (chunk.length % 4)) % 4)
    decodedOffset += meta.count * stride
    dst.accessors.push({ ...meta, bufferView: dst.bufferViews.length - 1, byteOffset: 0 })
    return dst.accessors.length - 1
  }

  // Gather active morph weights per mesh (from referencing nodes or mesh defaults)
  const nodeWeightsByMesh = new Map()
  for (const n of json.nodes || []) {
    if (n.mesh !== undefined && !nodeWeightsByMesh.has(n.mesh)) {
      nodeWeightsByMesh.set(n.mesh, n.weights || json.meshes[n.mesh].weights || [])
    }
  }

  for (let mi = 0; mi < json.meshes.length; mi++) {
    const srcMesh = json.meshes[mi]
    const dstMesh = dst.meshes[mi]
    const weightsForMesh = nodeWeightsByMesh.get(mi) || srcMesh.weights || []

    for (let pi = 0; pi < srcMesh.primitives.length; pi++) {
      const sp = srcMesh.primitives[pi]
      const dp = dstMesh.primitives[pi]
      const attrs = {}
      for (const [k, accId] of Object.entries(sp.attributes)) {
        attrs[k] = readAccessorArray(json, bin, accId).data
      }
      const targetsAttrs = (sp.targets || []).map(t => {
        const out = {}
        for (const [k, accId] of Object.entries(t)) {
          out[k] = readAccessorArray(json, bin, accId).data
        }
        return out
      })

      let indices = new Uint32Array(readAccessorArray(json, bin, sp.indices).data)
      let count = json.accessors[sp.attributes.POSITION].count
      const origTris = indices.length / 3
      origTrisTotal += origTris
      origVertsTotal += count

      const targetTris = computeTargetTriangles(model.id, origTris, targetsAttrs.length > 0)
      let used = null
      if (targetTris < origTris) {
        const { effectivePos, values, weights, totalStride } = buildSimplifierData(
          attrs,
          targetsAttrs,
          weightsForMesh,
          json,
          sp,
        )
        const errCeiling = model.id === 'spider-man' || model.id === 'batman'
          ? 0.0003
          : origTris > 600_000 ? 0.0006 : 0.00035
        const [simpIndices, err] = MeshoptSimplifier.simplifyWithAttributes(
          indices,
          effectivePos,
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
        used = []
        for (let i = 0; i < indices.length; i++) {
          const old = indices[i]
          if (remap[old] < 0) {
            remap[old] = used.length
            used.push(old)
          }
          indices[i] = remap[old]
        }
        count = used.length
      }

      const [vertRemap, uniqueVerts] = MeshoptEncoder.reorderMesh(indices, true, true)
      for (const [s, arr] of Object.entries(attrs)) {
        const w = TYPE_COMPS[json.accessors[sp.attributes[s]].type]
        attrs[s] = remapAttribute(arr, w, used, vertRemap, uniqueVerts)
      }
      for (let ti = 0; ti < targetsAttrs.length; ti++) {
        for (const [s, arr] of Object.entries(targetsAttrs[ti])) {
          const w = TYPE_COMPS[json.accessors[sp.targets[ti][s]].type]
          targetsAttrs[ti][s] = remapAttribute(arr, w, used, vertRemap, uniqueVerts)
        }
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
        delete meta.sparse
        delete meta.bufferView
        delete meta.byteOffset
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
        if (s === 'POSITION') dp.attributes[s] = encodeMeshoptBuffer(arr, meta, 'ATTRIBUTES', 'EXPONENTIAL', 15)
        else if (s === 'NORMAL') dp.attributes[s] = encodeMeshoptBuffer(arr, meta, 'ATTRIBUTES', 'EXPONENTIAL', 10)
        else if (s.startsWith('TEXCOORD')) dp.attributes[s] = encodeMeshoptBuffer(arr, meta, 'ATTRIBUTES', 'EXPONENTIAL', 12)
        else dp.attributes[s] = encodeMeshoptBuffer(arr, meta, 'ATTRIBUTES', 'NONE')
      }

      if (targetsAttrs.length) {
        dp.targets = targetsAttrs.map((tObj, ti) => {
          const outT = {}
          for (const [s, arr] of Object.entries(tObj)) {
            const origAcc = json.accessors[sp.targets[ti][s]]
            const meta = { ...origAcc, count }
            delete meta.min
            delete meta.max
            delete meta.sparse
            delete meta.bufferView
            delete meta.byteOffset
            let allZero = true
            for (let i = 0; i < arr.length; i++) {
              if (arr[i] !== 0) { allZero = false; break }
            }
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
            if (allZero) {
              dst.accessors.push(meta)
              outT[s] = dst.accessors.length - 1
            } else if (s === 'POSITION') {
              outT[s] = encodeMeshoptBuffer(arr, meta, 'ATTRIBUTES', 'EXPONENTIAL', 15)
            } else if (s === 'NORMAL') {
              outT[s] = encodeMeshoptBuffer(arr, meta, 'ATTRIBUTES', 'EXPONENTIAL', 10)
            } else {
              outT[s] = encodeMeshoptBuffer(arr, meta, 'ATTRIBUTES', 'NONE')
            }
          }
          return outT
        })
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
  }

  dst.buffers.push({
    byteLength: decodedOffset,
    extensions: { EXT_meshopt_compression: { fallback: true } },
  })
  dst.extensionsUsed = [...new Set([...(json.extensionsUsed || []), 'EXT_meshopt_compression'])]
  dst.extensionsRequired = [...new Set([...(json.extensionsRequired || []), 'EXT_meshopt_compression'])]

  const optBytes = writeGlb(dst, binChunks, outputPath)
  const summary = {
    id: model.id,
    rel: model.rel,
    origMB: +(origBytes / 1e6).toFixed(2),
    optMB: +(optBytes / 1e6).toFixed(2),
    reductionPct: +(100 * (1 - optBytes / origBytes)).toFixed(2),
    origTris: origTrisTotal,
    optTris: optTrisTotal,
    triReductionPct: +(100 * (1 - optTrisTotal / origTrisTotal)).toFixed(2),
    origVerts: origVertsTotal,
    optVerts: optVertsTotal,
    maxErr: +maxSimpErr.toFixed(6),
  }
  console.log('  Done:', summary)
  return summary
}

const results = []
for (const model of ALL_MODELS) {
  results.push(optimizeModel(model))
}
fs.writeFileSync('f:/sculpt-stroke-portfolio/optimized-pilots/optimization-report.json', JSON.stringify(results, null, 2))
console.log('\n=== ALL 12 MODELS OPTIMIZATION SUMMARY ===')
console.table(results.map(({ id, origMB, optMB, reductionPct, origTris, optTris, triReductionPct, maxErr }) => ({
  id, origMB, optMB, reductionPct, origTris, optTris, triReductionPct, maxErr,
})))
