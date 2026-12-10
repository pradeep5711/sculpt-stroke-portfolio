import {useLayoutEffect} from 'react'

// Opt-in runtime emissive overrides for explicitly selected meshes only.
// Unselected meshes keep their original materials untouched.
export default function EmissiveOverrides({object,overrides}){
 useLayoutEffect(()=>{
  const entries=Object.entries(overrides||{})
  if(!object||!entries.length)return
  const map=new Map(entries)
  const assignments=[],owned=new Map()
  const cloneWithEmissive=(source,spec)=>{
   if(!source?.isMeshStandardMaterial)return source
   const key=`${source.uuid}|${spec.color}|${spec.intensity}`
   if(owned.has(key))return owned.get(key)
   const material=source.clone()
   if(source.onBeforeCompile){
    material.onBeforeCompile=source.onBeforeCompile
    material.customProgramCacheKey=source.customProgramCacheKey
   }
   material.emissive.set(spec.color)
   material.emissiveIntensity=spec.intensity
   owned.set(key,material)
   return material
  }
  object.traverseVisible(node=>{
   if(!node.isMesh)return
   const spec=map.get(node.userData?.lightingMeshKey)
   if(!spec)return
   assignments.push([node,node.material])
   node.material=Array.isArray(node.material)?node.material.map(m=>cloneWithEmissive(m,spec)):cloneWithEmissive(node.material,spec)
  })
  return()=>{
   assignments.forEach(([node,material])=>{node.material=material})
   owned.forEach(material=>material.dispose())
  }
 },[object,overrides])
 return null
}
