import savedProfiles from './modelLightingPresets.json' with {type:'json'}
import {lightingControlDefaults,validateLightingProfiles} from './lightingProfileSchema.js'

// Individual lighting adjustments only: imported color, roughness and metalness
// remain unchanged. Values assume the existing normalized model size (5 units).
const neutral={exposure:0.82,environment:0.18,environmentBlur:0.04,key:3,fill:0.55,rim:0.9,ambient:0.12,accents:[]}
const settings={
 yazhi:{exposure:0.78,environment:0.28,environmentBlur:0.06,key:2.5,fill:0.65,rim:0.8,ambient:0.12,accents:[['#D4AF37',0.12]]},
 'spore-king':{exposure:0.62,environment:0.12,key:2.2,fill:0.65,rim:0.85,ambient:0.14,accents:[['#D4AF37',0.16]]},
 'totem-warden':{exposure:0.70,environment:0.12,key:2.2,fill:0.60,rim:0.8,ambient:0.14,accents:[['#C17B39',0.10]]},
 deadpool:{exposure:0.74,environment:0.10,environmentBlur:0.08,key:2.3,fill:0.70,rim:0.65,ambient:0.14,accents:[['#E53935',0.10]]},
 ronin:{exposure:0.80,environment:0.16,key:2.6,fill:0.75,rim:0.85,ambient:0.16,accents:[]},
 'doctor-doom':{exposure:0.66,environment:0.22,environmentBlur:0.07,key:2.2,fill:0.70,rim:0.85,ambient:0.14,accents:[['#22A65D',0.12]]},
 'imaginary-model-1':{exposure:0.80,environment:0.18,key:2.6,fill:0.75,rim:0.85,ambient:0.16,accents:[]},
 'faceless-mourner':{exposure:0.67,environment:0.10,key:2.1,fill:0.60,rim:0.85,ambient:0.16,accents:[['#8C3434',0.06]]},
 'black-panther':{exposure:0.74,environment:0.09,environmentBlur:0.10,key:2.2,fill:0.70,rim:0.85,ambient:0.16,accents:[['#9656DC',0.06]]},
 batman:{exposure:0.76,environment:0.08,environmentBlur:0.10,key:2.1,fill:0.75,rim:0.75,ambient:0.16,accents:[['#6487AC',0.05]]},
 'spider-man':{exposure:0.75,environment:0.08,environmentBlur:0.10,key:2.1,fill:0.70,rim:0.65,ambient:0.14,accents:[['#438BFF',0.025],['#E53935',0.015]]},
 toothless:{exposure:0.80,environment:0.16,key:2.5,fill:0.80,rim:1.15,ambient:0.18,accents:[['#629DB5',0.08]]},
}
const finalizedProfiles=validateLightingProfiles(savedProfiles)
export const modelLightingProfiles=Object.fromEntries(Object.entries(settings).map(([id,values])=>[id,{...structuredClone(lightingControlDefaults),...neutral,...values,...finalizedProfiles[id]}]))
export function resolveLightingProfileId(id,modelUrl=''){
 let filename=modelUrl.split(/[?#]/)[0].split('/').pop()||''
 try{filename=decodeURIComponent(filename)}catch{/* Keep malformed URL text safely. */}
 filename=filename.replace(/\.(glb|gltf|obj)$/i,'')
 const aliases={'image-creature':'spore-king',yaazhi:'yazhi'}
 const named=aliases[id]||id,fromUrl=aliases[filename]||filename
 return Object.hasOwn(modelLightingProfiles,named)?named:Object.hasOwn(modelLightingProfiles,fromUrl)?fromUrl:null
}
// Keep existing navigation integration: accept an ID or the lazy-loaded model URL.
export function getLightingProfile(id,modelUrl=''){
 return modelLightingProfiles[resolveLightingProfileId(id,modelUrl)]||{...structuredClone(lightingControlDefaults),...neutral}
}
