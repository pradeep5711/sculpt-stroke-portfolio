import {useLayoutEffect} from 'react'
import * as THREE from 'three'

function mapMaterialSlot(material,transform){
 return Array.isArray(material)?material.map(transform):transform(material)
}

function buildDiagnosticMaterial(mode,source,geometry,created){
 if(mode==='unlit-color0'){
  const material=new THREE.MeshBasicMaterial({
   color:0xffffff,
   vertexColors:Boolean(geometry.getAttribute('color')),
   side:source?.side??THREE.DoubleSide,
   transparent:source?.transparent??false,
   opacity:source?.opacity??1,
   // Raw COLOR_0 inspection: no lighting, environment or tone mapping.
   toneMapped:false,
   fog:false,
  })
  created.push(material)
  return material
 }
 if(mode==='neutral-clay'){
  const material=new THREE.MeshStandardMaterial({
   color:'#b8b2a8',
   roughness:1,
   metalness:0,
   envMapIntensity:0.25,
   vertexColors:false,
   side:source?.side??THREE.DoubleSide,
   flatShading:false,
  })
  created.push(material)
  return material
 }
 return source
}

export default function DeadpoolDiagnosticController({entries,mode,isolatedId}){
 // Material swaps are keyed only by mode. Isolation must not reset the tree's
 // materials, otherwise Manual Lighting Studio overrides are discarded.
 useLayoutEffect(()=>{
  if(!import.meta.env.DEV||!entries?.length)return
  const created=[]
  for(const entry of entries){
   // The GLB has no NORMAL accessors, so every mode keeps the viewer's
   // generated-normal geometry. Only the material pipeline changes.
   const geometry=entry.nomadGeometry
   // oxlint-disable-next-line react/immutability -- Three.js mesh overrides are imperative dev-only diagnostic state.
   entry.mesh.geometry=geometry
   if(mode==='original-glb'){
    // oxlint-disable-next-line react/immutability -- Dev-only diagnostic material override.
    entry.mesh.material=entry.originalMaterial
   }else if(mode==='nomad'){
    // oxlint-disable-next-line react/immutability -- Dev-only diagnostic material override.
    entry.mesh.material=entry.nomadMaterial
   }else{
    const cache=new Map()
    // oxlint-disable-next-line react/immutability -- Dev-only diagnostic material override.
    entry.mesh.material=mapMaterialSlot(entry.originalMaterial,source=>{
     if(cache.has(source))return cache.get(source)
     const next=buildDiagnosticMaterial(mode,source,geometry,created)
     cache.set(source,next)
     return next
    })
   }
  }
  return()=>{
   for(const entry of entries){
    entry.mesh.geometry=entry.nomadGeometry
    entry.mesh.material=entry.nomadMaterial
   }
   created.forEach(material=>material.dispose())
  }
 },[entries,mode])
 useLayoutEffect(()=>{
  if(!import.meta.env.DEV||!entries?.length)return
  // oxlint-disable-next-line react/immutability -- Dev-only diagnostic visibility override.
  for(const entry of entries)entry.mesh.visible=isolatedId==null||entry.id===isolatedId
  // oxlint-disable-next-line react/immutability -- Restore original scene visibility.
  return()=>{for(const entry of entries)entry.mesh.visible=true}
 },[entries,isolatedId])
 return null
}
