import * as THREE from 'three'

const cache=new WeakMap()
// Three's glTF loader imports COLOR_0 morph paint, but not Nomad's COLOR_1
// roughness/metallic layer deltas. Decode those accessors using the same parser.
export function loadDeadpoolLayerPaint(parser){
 if(!cache.has(parser))cache.set(parser,Promise.all(parser.json.meshes.flatMap((mesh,meshIndex)=>mesh.primitives.map(async(primitive,primitiveIndex)=>{
  const targets=primitive.targets||[]
  if(!targets.some(target=>target.COLOR_1!==undefined))return null
  const attributes=await Promise.all(targets.map(target=>target.COLOR_1===undefined?null:parser.getDependency('accessor',target.COLOR_1)))
  return [`${meshIndex}:${primitiveIndex}`,attributes]
 }))).then(entries=>new Map(entries.filter(Boolean))))
 return cache.get(parser)
}

export function restoreDeadpoolLayerPaint(object,clones,parser,layers,cloneGeometry){
 const originals=new Map([...clones].map(([original,clone])=>[clone,original]))
 const geometries=new Set(),paintCache=new Map()
 let corrected=0
 object.traverseVisible(mesh=>{
  if(!mesh.isMesh)return
  const association=parser.associations.get(originals.get(mesh))
  const key=`${association?.meshes}:${association?.primitives??0}`,targets=layers.get(key)
  const base=mesh.geometry.getAttribute('color_1'),weights=mesh.morphTargetInfluences||[]
  if(!base||!targets||!targets.some((target,index)=>target&&weights[index]))return
  if(base.itemSize!==4||targets.some(target=>target&&(target.count!==base.count||target.itemSize<2)))return
  const signature=mesh.geometry.uuid+'|'+key+'|'+weights.join(',')
  let geometry=paintCache.get(signature)
  if(!paintCache.has(signature)){
   const paint=new Uint16Array(base.count*4)
   let changed=false
   for(let i=0;i<base.count;i++)for(let channel=0;channel<4;channel++){
    const original=base.getComponent(i,channel)
    let value=original
    if(channel<2)targets.forEach((target,index)=>{if(target)value+=target.getComponent(i,channel)*(weights[index]||0)})
    if(!Number.isFinite(value))return
    if(Math.abs(value-original)>1e-8)changed=true
    paint[i*4+channel]=Math.round(THREE.MathUtils.clamp(value,0,1)*65535)
   }
   geometry=null
   if(changed){geometry=cloneGeometry(mesh.geometry);geometry.setAttribute('color_1',new THREE.Uint16BufferAttribute(paint,4,true));geometries.add(geometry)}
   paintCache.set(signature,geometry)
  }
  if(geometry){mesh.geometry=geometry;corrected++}
 })
 return {geometries,corrected}
}
