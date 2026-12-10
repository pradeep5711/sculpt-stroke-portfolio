import * as THREE from 'three'

const cache=new WeakMap()

/**
 * Decode Nomad's COLOR_1 morph layer targets (roughness/metalness deltas)
 * via the glTF parser so Black Panther layer compositing can restore both
 * COLOR_0 and COLOR_1 without modifying the source GLB.
 */
export function loadBlackPantherLayerPaint(parser){
 if(!cache.has(parser))cache.set(parser,Promise.all(parser.json.meshes.flatMap((mesh,meshIndex)=>mesh.primitives.map(async(primitive,primitiveIndex)=>{
  const targets=primitive.targets||[]
  if(!targets.some(target=>target.COLOR_1!==undefined))return null
  const attributes=await Promise.all(targets.map(target=>target.COLOR_1===undefined?null:parser.getDependency('accessor',target.COLOR_1)))
  return [`${meshIndex}:${primitiveIndex}`,attributes]
 }))).then(entries=>new Map(entries.filter(Boolean))))
 return cache.get(parser)
}

/**
 * Nomad exports multi-layer paint morph targets relative to the base vertex
 * color (d = alpha * (layer - base)), whereas glTF/Three.js blends morph
 * targets additively. Summing multiple active layers subtracts base.r twice
 * and keeps positive G/B deltas, turning the lower body and waist cyan.
 * Composite active COLOR_0 and COLOR_1 layers alpha-over into base attributes
 * and strip morphAttributes.color while keeping morph positions/normals intact.
 */
export function restoreBlackPantherLayerPaint(object,clones,parser,layers,cloneGeometry){
 const originals=new Map([...clones].map(([original,clone])=>[clone,original]))
 const geometries=new Set()
 let corrected=0

 object.traverseVisible(mesh=>{
  if(!mesh.isMesh)return
  const weights=mesh.morphTargetInfluences||[]
  if(!weights.some(Boolean))return

  const association=parser.associations.get(originals.get(mesh))
  const key=`${association?.meshes}:${association?.primitives??0}`
  const morph0=mesh.geometry.morphAttributes?.color
  const targets1=layers?.get(key)
  const hasActive0=Boolean(morph0&&weights.some((w,i)=>w&&morph0[i]))
  const hasActive1=Boolean(targets1&&weights.some((w,i)=>w&&targets1[i]))
  if(!hasActive0&&!hasActive1)return

  const base0=mesh.geometry.getAttribute('color')
  const base1=mesh.geometry.getAttribute('color_1')
  const apply0=hasActive0&&base0&&base0.itemSize>=3&&!morph0.some((t,i)=>weights[i]&&t&&(t.count!==base0.count||t.itemSize<4))
  const apply1=hasActive1&&base1&&base1.itemSize===4&&!targets1.some((t,i)=>weights[i]&&t&&(t.count!==base1.count||t.itemSize<4))
  if(!apply0&&!apply1)return

  const geometry=cloneGeometry(mesh.geometry)
  if(apply0){
   const paint0=new Uint16Array(base0.count*4)
   for(let i=0;i<base0.count;i++){
    const br=base0.getX(i),bg=base0.getY(i),bb=base0.getZ(i)
    const ba=base0.itemSize>=4?base0.getW(i):1
    let r=br,g=bg,b=bb
    for(let ti=0;ti<weights.length;ti++){
     const w=weights[ti],t=morph0[ti]
     if(!w||!t)continue
     const a=THREE.MathUtils.clamp(t.getW(i)*w,0,1)
     r=r*(1-a)+br*a+t.getX(i)*w
     g=g*(1-a)+bg*a+t.getY(i)*w
     b=b*(1-a)+bb*a+t.getZ(i)*w
    }
    paint0[i*4]=Math.round(THREE.MathUtils.clamp(r,0,1)*65535)
    paint0[i*4+1]=Math.round(THREE.MathUtils.clamp(g,0,1)*65535)
    paint0[i*4+2]=Math.round(THREE.MathUtils.clamp(b,0,1)*65535)
    paint0[i*4+3]=Math.round(THREE.MathUtils.clamp(ba,0,1)*65535)
   }
   geometry.setAttribute('color',new THREE.Uint16BufferAttribute(paint0,4,true))
   delete geometry.morphAttributes.color
  }

  if(apply1){
   const paint1=new Uint16Array(base1.count*4)
   for(let i=0;i<base1.count;i++){
    const br=base1.getX(i),bg=base1.getY(i)
    let r=br,m=bg
    for(let ti=0;ti<weights.length;ti++){
     const w=weights[ti],t=targets1[ti]
     if(!w||!t)continue
     const a=THREE.MathUtils.clamp(t.getW(i)*w,0,1)
     r=r*(1-a)+br*a+t.getX(i)*w
     m=m*(1-a)+bg*a+t.getY(i)*w
    }
    paint1[i*4]=Math.round(THREE.MathUtils.clamp(r,0,1)*65535)
    paint1[i*4+1]=Math.round(THREE.MathUtils.clamp(m,0,1)*65535)
    paint1[i*4+2]=Math.round(THREE.MathUtils.clamp(base1.getZ(i),0,1)*65535)
    paint1[i*4+3]=Math.round(THREE.MathUtils.clamp(base1.getW(i),0,1)*65535)
   }
   geometry.setAttribute('color_1',new THREE.Uint16BufferAttribute(paint1,4,true))
  }

  mesh.geometry=geometry
  geometries.add(geometry)
  corrected++
 })

 return {geometries,corrected}
}

/**
 * Nomad exported Black Panther's black suit paint with its default 0.251
 * roughness, causing excessive specular glare across the upper body in Three.js.
 * Raise non-metallic suit roughness to a satin 0.50 while keeping metallic
 * silver ornaments/trim (metalness >= 0.35) and glossy eyes (roughness < 0.10) untouched.
 */
export function applyBlackPantherSuitMaterials(object){
 if(!object)return new Set()
 const owned=new Map()
 const enhance=source=>{
  if(!source?.isMeshStandardMaterial)return source
  if(owned.has(source))return owned.get(source)
  const material=source.clone()
  const previousCompile=source.onBeforeCompile
  material.onBeforeCompile=function(shader,renderer){
   previousCompile?.call(this,shader,renderer)
   shader.fragmentShader=shader.fragmentShader.replace(
    '#include <metalnessmap_fragment>',
    '#include <metalnessmap_fragment>\nfloat pantherSuitMask = (1.0 - smoothstep(0.06, 0.35, metalnessFactor)) * smoothstep(0.10, 0.19, roughnessFactor);\nroughnessFactor = mix(roughnessFactor, max(roughnessFactor, 0.50), pantherSuitMask);',
   )
  }
  const previousKey=source.customProgramCacheKey?.()||''
  material.customProgramCacheKey=()=>`${previousKey}|black-panther-suit-v1`
  owned.set(source,material)
  return material
 }
 object.traverseVisible(node=>{
  if(!node.isMesh)return
  node.material=Array.isArray(node.material)?node.material.map(enhance):enhance(node.material)
 })
 return new Set(owned.values())
}
