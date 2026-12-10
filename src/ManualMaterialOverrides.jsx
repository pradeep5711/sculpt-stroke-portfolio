import {useLayoutEffect,useRef} from 'react'

// Runtime clones only. Removing manual overrides restores the original PBR paint,
// maps and material references, including the viewer's Nomad COLOR_1 shader hook.
export default function ManualMaterialOverrides({object,roughness,metalness}){
 const handles=useRef([])
 useLayoutEffect(()=>{
  const assignments=[],owned=new Map(),uniforms=[]
  const clone=source=>{
   if(!source.isMeshStandardMaterial)return source
   if(owned.has(source))return owned.get(source)
   const material=source.clone()
   const controls={studioRoughness:{value:-1},studioMetalness:{value:-1}}
   material.onBeforeCompile=function(shader,renderer){
    source.onBeforeCompile.call(this,shader,renderer)
    Object.assign(shader.uniforms,controls)
    shader.fragmentShader='uniform float studioRoughness;\nuniform float studioMetalness;\n'+shader.fragmentShader
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_fragment>',
     'if(studioRoughness >= 0.0) roughnessFactor = studioRoughness;\nif(studioMetalness >= 0.0) metalnessFactor = studioMetalness;\n#include <lights_physical_fragment>')
   }
   material.customProgramCacheKey=()=>source.customProgramCacheKey()+'|manual-pbr-v1'
   owned.set(source,material);uniforms.push(controls)
   return material
  }
  object.traverseVisible(node=>{
   if(!node.isMesh)return
   assignments.push([node,node.material])
   node.material=Array.isArray(node.material)?node.material.map(clone):clone(node.material)
  })
  handles.current=uniforms
  return()=>{
   assignments.forEach(([node,material])=>{node.material=material})
   owned.forEach(material=>material.dispose());handles.current=[]
  }
 },[object])
 useLayoutEffect(()=>{
  handles.current.forEach(uniforms=>{
   uniforms.studioRoughness.value=roughness??-1
   uniforms.studioMetalness.value=metalness??-1
  })
 },[object,roughness,metalness])
 return null
}
