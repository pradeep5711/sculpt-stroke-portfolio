import {createInitialLights} from './lightingProfileSchema.js'

// Ronin's crimson eye spheres are glTF nodes 26 and 76 (shared mesh 21, material 21).
export const RONIN_EYE_EMISSIVE_OVERRIDES={
 'node-26':{color:'#e01022',intensity:2.1},
 'node-76':{color:'#e01022',intensity:2.1},
}

export const RONIN_EYE_BLOOM={
 enabled:true,
 intensity:0.42,
 threshold:0.18,
 radius:0.32,
 selective:true,
}

export const RONIN_EYE_SHADOW={
 enabled:true,
 quality:'high',
 softness:2.0,
 bias:-0.0004,
 normalBias:0.02,
}

export function enhanceRoninProfile(profile){
 if(!profile)return profile
 const hasEmissive=Boolean(profile.emissiveOverrides&&Object.keys(profile.emissiveOverrides).length)
 const hasBloom=Boolean(profile.bloom?.enabled)
 const hasShadow=Boolean(profile.shadow?.enabled)
 const lights=profile.lights||(createInitialLights(profile))
 return {
  ...profile,
  lights,
  shadow:hasShadow?profile.shadow:{...RONIN_EYE_SHADOW},
  bloom:hasBloom?profile.bloom:{...RONIN_EYE_BLOOM},
  emissiveOverrides:hasEmissive?profile.emissiveOverrides:{...RONIN_EYE_EMISSIVE_OVERRIDES},
 }
}

// Non-destructive fragment-level ambient occlusion around Ronin's sculpted eye
// sockets (Node 0 "Mesh", centered behind eye spheres at [+-0.144, -0.098, 0.255]).
export function applyRoninEyeSocketAO(object,clones,parser){
 if(!object||!clones||!parser)return new Set()
 const owned=new Set()
 let headMesh=null
 for(const [original,clone] of clones){
  if(!clone.isMesh)continue
  const nodeIndex=parser.associations.get(original)?.nodes
  if(nodeIndex===0){headMesh=clone;break}
 }
 if(!headMesh)return owned
 const applyToMaterial=source=>{
  if(!source?.isMeshStandardMaterial)return source
  const material=source.clone()
  const previousCompile=source.onBeforeCompile
  material.onBeforeCompile=function(shader,renderer){
   previousCompile?.call(this,shader,renderer)
   shader.vertexShader='varying vec3 vRoninLocalPos;\n'+shader.vertexShader
   shader.vertexShader=shader.vertexShader.replace(
    '#include <begin_vertex>',
    '#include <begin_vertex>\nvRoninLocalPos = position;',
   )
   shader.fragmentShader=
    'varying vec3 vRoninLocalPos;\n'+
    'float roninSocketAO(vec3 p){\n'+
    ' vec3 r = vec3(0.078, 0.056, 0.055);\n'+
    ' float dL = length((p - vec3(0.144, -0.098, 0.255)) / r);\n'+
    ' float dR = length((p - vec3(-0.144, -0.098, 0.255)) / r);\n'+
    ' return smoothstep(0.45, 1.15, min(dL, dR));\n'+
    '}\n'+
    shader.fragmentShader
   shader.fragmentShader=shader.fragmentShader
    .replace(
     '#include <color_fragment>',
     '#include <color_fragment>\nfloat roninSocketAoFactor = roninSocketAO(vRoninLocalPos);\ndiffuseColor.rgb *= mix(0.05, 1.0, roninSocketAoFactor);',
    )
    .replace(
     '#include <lights_fragment_end>',
     '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= mix(0.06, 1.0, roninSocketAoFactor);\nreflectedLight.indirectSpecular *= mix(0.01, 1.0, roninSocketAoFactor * roninSocketAoFactor);\nreflectedLight.directDiffuse *= mix(0.22, 1.0, roninSocketAoFactor);\nreflectedLight.directSpecular *= mix(0.02, 1.0, roninSocketAoFactor * roninSocketAoFactor);',
    )
  }
  const previousKey=source.customProgramCacheKey?.()||''
  material.customProgramCacheKey=()=>`${previousKey}|ronin-socket-ao-v1`
  owned.add(material)
  return material
 }
 headMesh.material=Array.isArray(headMesh.material)?headMesh.material.map(applyToMaterial):applyToMaterial(headMesh.material)
 return owned
}
