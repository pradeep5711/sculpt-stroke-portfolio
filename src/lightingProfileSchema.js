export const lightingModelIds=['yazhi','spore-king','totem-warden','deadpool','ronin','doctor-doom','imaginary-model-1','faceless-mourner','black-panther','batman','spider-man','toothless']
export const toneMappingNames=['aces','neutral','agx','linear','reinhard','cineon','none']
export const lightTypeNames=['directional','point','spot']
export const shadowQualityNames=['low','medium','high']
export const shadowMapSizes={low:512,medium:1024,high:2048}
export const ssaoQualityNames=['low','medium','high']
export const MAX_INITIAL_ACTIVE_LIGHTS=4
export const MAX_LIGHTS=8

export const defaultShadowSettings={enabled:false,intensity:1,quality:'medium',softness:2,bias:-0.0005,normalBias:0.02}
export const defaultSsaoSettings={enabled:false,intensity:0.75,radius:0.15,quality:'medium'}
export const defaultBloomSettings={enabled:false,intensity:0.6,threshold:0.85,radius:0.4,selective:false}

export const lightingControlDefaults={
 keyColor:'#ffffff',
 fillColor:'#ffffff',
 rimColor:'#ffffff',
 keyPosition:[4,5,6],
 fillPosition:[-5,2,4],
 rimPosition:[2,4,-5],
 rotation:0,
 background:'#101018',
 toneMapping:'aces',
 contrast:1,
 saturation:1,
 roughness:null,
 metalness:null,
 shadowIntensity:0,
 accentScale:1,
 lights:null,
 shadow:{...defaultShadowSettings},
 ssao:{...defaultSsaoSettings},
 bloom:{...defaultBloomSettings},
 emissiveOverrides:{},
}

const ranges={exposure:[0.1,3],contrast:[0,2],saturation:[0,2],ambient:[0,5],key:[0,20],fill:[0,20],rim:[0,20],environment:[0,3],environmentBlur:[0,0.5],rotation:[-180,180],roughness:[0,1],metalness:[0,1],shadowIntensity:[0,1],accentScale:[0,2]}
const colors=new Set(['keyColor','fillColor','rimColor','background'])
const positions=new Set(['keyPosition','fillPosition','rimPosition'])
const color=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)
const finite=(value,min,max)=>typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max
const vec3=value=>Array.isArray(value)&&value.length===3&&value.every(n=>finite(n,-30,30))

export function formatLightName(index){
 return `Light ${String(index).padStart(2,'0')}`
}

export function nextLightIndex(lights){
 const used=new Set()
 for(const light of lights||[]){
  const match=/^Light\s+(\d+)$/i.exec(light?.name||'')
  if(match)used.add(Number(match[1]))
 }
 let next=1
 while(used.has(next))next++
 return next
}

function rotateY(point,degrees){
 if(!degrees)return [...point]
 const rad=degrees*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad)
 return [Number((point[0]*c+point[2]*s).toFixed(3)),point[1],Number((-point[0]*s+point[2]*c).toFixed(3))]
}

export function createInitialLights(profile){
 const rot=profile.rotation??0
 const list=[
  {id:'light-01',name:'Light 01',type:'directional',enabled:true,color:profile.keyColor||'#ffffff',intensity:profile.key??2.5,position:rotateY(profile.keyPosition||[4,5,6],rot),target:[0,0,0],distance:0,decay:2,angle:0.6,penumbra:0.4,castShadow:true},
  {id:'light-02',name:'Light 02',type:'directional',enabled:true,color:profile.fillColor||'#ffffff',intensity:profile.fill??0.65,position:rotateY(profile.fillPosition||[-5,2,4],rot),target:[0,0,0],distance:0,decay:2,angle:0.6,penumbra:0.4,castShadow:false},
  {id:'light-03',name:'Light 03',type:'directional',enabled:true,color:profile.rimColor||'#ffffff',intensity:profile.rim??0.8,position:rotateY(profile.rimPosition||[2,4,-5],rot),target:[0,0,0],distance:0,decay:2,angle:0.6,penumbra:0.4,castShadow:false},
 ]
 const accents=profile.accents||[],scale=profile.accentScale??1
 accents.forEach(([accentColor,accentIntensity],index)=>{
  if(list.length>=MAX_LIGHTS)return
  const num=list.length+1
  const activeCount=list.filter(item=>item.enabled).length
  list.push({
   id:`light-${String(num).padStart(2,'0')}`,
   name:formatLightName(num),
   type:'point',
   enabled:activeCount<MAX_INITIAL_ACTIVE_LIGHTS,
   color:accentColor,
   intensity:Number(Math.min(20,Math.max(0,accentIntensity*scale)).toFixed(3)),
   position:rotateY(index?[5,2,-4]:[-4,3,-5],rot),
   target:[0,0,0],
   distance:0,
   decay:2,
   angle:0.6,
   penumbra:0.4,
   castShadow:false,
  })
 })
 return list
}

function validateLight(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Invalid light entry.')
 const id=typeof input.id==='string'&&/^[a-z0-9_-]{1,40}$/i.test(input.id)?input.id:null
 const name=typeof input.name==='string'&&input.name.trim().length>=1&&input.name.trim().length<=40?input.name.trim():null
 if(!id||!name)throw new Error('Invalid light identifier or name.')
 if(!lightTypeNames.includes(input.type))throw new Error(`Invalid light type: ${input.type}`)
 if(typeof input.enabled!=='boolean')throw new Error('Invalid light enabled flag.')
 if(!color(input.color))throw new Error('Invalid light color.')
 if(!finite(input.intensity,0,20))throw new Error('Invalid light intensity.')
 if(!vec3(input.position))throw new Error('Invalid light position.')
 const target=input.target===undefined?[0,0,0]:input.target
 if(!vec3(target))throw new Error('Invalid light target.')
 const distance=input.distance===undefined?0:input.distance
 const decay=input.decay===undefined?2:input.decay
 const angle=input.angle===undefined?0.6:input.angle
 const penumbra=input.penumbra===undefined?0.4:input.penumbra
 if(!finite(distance,0,100)||!finite(decay,0,4)||!finite(angle,0.05,1.5)||!finite(penumbra,0,1))throw new Error('Invalid light optics setting.')
 if(typeof input.castShadow!=='boolean')throw new Error('Invalid light castShadow flag.')
 return {id,name,type:input.type,enabled:input.enabled,color:input.color,intensity:input.intensity,position:[...input.position],target:[...target],distance,decay,angle,penumbra,castShadow:input.castShadow}
}

function validateShadow(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Invalid shadow object.')
 const out={...defaultShadowSettings}
 for(const [key,value] of Object.entries(input)){
  if(key==='enabled'&&typeof value==='boolean')out.enabled=value
  else if(key==='intensity'&&finite(value,0,1))out.intensity=value
  else if(key==='quality'&&shadowQualityNames.includes(value))out.quality=value
  else if(key==='softness'&&finite(value,0,10))out.softness=value
  else if(key==='bias'&&finite(value,-0.01,0.01))out.bias=value
  else if(key==='normalBias'&&finite(value,0,0.1))out.normalBias=value
  else throw new Error(`Invalid shadow setting: ${key}`)
 }
 return out
}

function validateSsao(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Invalid ssao object.')
 const out={...defaultSsaoSettings}
 for(const [key,value] of Object.entries(input)){
  if(key==='enabled'&&typeof value==='boolean')out.enabled=value
  else if(key==='intensity'&&finite(value,0,2))out.intensity=value
  else if(key==='radius'&&finite(value,0.01,2))out.radius=value
  else if(key==='quality'&&ssaoQualityNames.includes(value))out.quality=value
  else throw new Error(`Invalid SSAO setting: ${key}`)
 }
 return out
}

function validateBloom(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Invalid bloom object.')
 const out={...defaultBloomSettings}
 for(const [key,value] of Object.entries(input)){
  if((key==='enabled'||key==='selective')&&typeof value==='boolean')out[key]=value
  else if(key==='intensity'&&finite(value,0,3))out.intensity=value
  else if(key==='threshold'&&finite(value,0,2))out.threshold=value
  else if(key==='radius'&&finite(value,0,1))out.radius=value
  else throw new Error(`Invalid bloom setting: ${key}`)
 }
 return out
}

function validateEmissiveOverrides(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Invalid emissiveOverrides object.')
 const entries=Object.entries(input)
 if(entries.length>64)throw new Error('Too many emissive overrides.')
 const out={}
 for(const [meshKey,value] of entries){
  if(typeof meshKey!=='string'||meshKey.length<1||meshKey.length>80)throw new Error('Invalid emissive mesh key.')
  if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Invalid emissive override entry.')
  if(!color(value.color)||!finite(value.intensity,0,10))throw new Error('Invalid emissive override color or intensity.')
  out[meshKey]={color:value.color,intensity:value.intensity}
 }
 return out
}

// Strict, shared validation for browser presets, JSON export and source application.
export function validateLightingProfile(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Expected a lighting profile object.')
 const result={}
 for(const [key,value] of Object.entries(input)){
  if(key==='lights'){
   if(value===null){result.lights=null;continue}
   if(!Array.isArray(value)||value.length>MAX_LIGHTS)throw new Error('Invalid lights array.')
   result.lights=value.map(validateLight)
   continue
  }
  if(key==='shadow'){result.shadow=validateShadow(value);continue}
  if(key==='ssao'){result.ssao=validateSsao(value);continue}
  if(key==='bloom'){result.bloom=validateBloom(value);continue}
  if(key==='emissiveOverrides'){result.emissiveOverrides=validateEmissiveOverrides(value);continue}
  let valid=false
  if(Object.hasOwn(ranges,key))valid=((key==='roughness'||key==='metalness')&&value===null)||finite(value,...ranges[key])
  else if(colors.has(key))valid=color(value)
  else if(positions.has(key))valid=vec3(value)
  else if(key==='toneMapping')valid=toneMappingNames.includes(value)
  else if(key==='accents')valid=Array.isArray(value)&&value.length<=8&&value.every(a=>Array.isArray(a)&&a.length===2&&color(a[0])&&finite(a[1],0,20))
  if(!valid)throw new Error(`Invalid lighting setting: ${key}`)
  result[key]=structuredClone(value)
 }
 return result
}

export function validateLightingProfiles(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Expected profiles keyed by model ID.')
 const result={}
 for(const [id,profile] of Object.entries(input)){
  if(!lightingModelIds.includes(id))throw new Error(`Unknown model ID: ${id}`)
  result[id]=validateLightingProfile(profile)
 }
 return result
}
