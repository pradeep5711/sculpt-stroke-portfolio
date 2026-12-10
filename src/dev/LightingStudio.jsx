import {useEffect,useRef,useState} from 'react'
import {modelLightingProfiles} from '../modelLightingProfiles.js'
import {
 MAX_INITIAL_ACTIVE_LIGHTS,
 MAX_LIGHTS,
 createInitialLights,
 defaultBloomSettings,
 defaultShadowSettings,
 defaultSsaoSettings,
 formatLightName,
 lightTypeNames,
 lightingModelIds,
 nextLightIndex,
 shadowQualityNames,
 ssaoQualityNames,
 toneMappingNames,
 validateLightingProfile,
 validateLightingProfiles,
} from '../lightingProfileSchema.js'
import './LightingStudio.css'

const STORAGE_KEY='sculpt-stroke-lighting-studio-v1'
const local=()=>import.meta.env.DEV&&['localhost','127.0.0.1','[::1]'].includes(window.location.hostname)
const round3=value=>Number(value.toFixed(3))
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value))

function loadStore(){
 try{
  const stored=JSON.parse(localStorage.getItem(STORAGE_KEY)||'{}')
  return {presets:validateLightingProfiles(stored.presets||{}),drafts:validateLightingProfiles(stored.drafts||{})}
 }catch{return {presets:{},drafts:{}}}
}

function sphericalFromLight(position,target=[0,0,0]){
 const dx=position[0]-target[0],dy=position[1]-target[1],dz=position[2]-target[2]
 const radius=Math.max(0.25,Math.hypot(dx,dy,dz))
 const azimuth=Math.atan2(dx,dz)*180/Math.PI
 const elevation=Math.asin(clamp(dy/radius,-1,1))*180/Math.PI
 return {radius,azimuth:Math.round(azimuth),elevation:Math.round(elevation)}
}

function positionFromSpherical(target,radius,azimuthDeg,elevationDeg){
 const az=azimuthDeg*Math.PI/180,el=clamp(elevationDeg,-89,89)*Math.PI/180
 const horiz=radius*Math.cos(el)
 return [
  round3(clamp(target[0]+horiz*Math.sin(az),-30,30)),
  round3(clamp(target[1]+radius*Math.sin(el),-30,30)),
  round3(clamp(target[2]+horiz*Math.cos(az),-30,30)),
 ]
}

function NumberControl({label,value,min=0,max=5,step=0.01,onChange,disabled=false}){
 const update=event=>{
  if(event.target.value==='')return
  const next=Number(event.target.value)
  if(Number.isFinite(next))onChange(Math.min(max,Math.max(min,next)))
 }
 return <label className="lighting-studio-number"><span>{label}</span><input aria-label={`${label} slider`} type="range" min={min} max={max} step={step} value={value} disabled={disabled} onChange={update}/><input aria-label={`${label} value`} type="number" min={min} max={max} step={step} value={value} disabled={disabled} onChange={update}/></label>
}

export default function LightingStudio({
 profileId,
 originalProfile,
 modelMeshes=[],
 selectedLightId,
 gizmoHandleMode='position',
 showGizmos=true,
 apiRef,
 onSelectLight,
 onGizmoHandleModeChange,
 onShowGizmosChange,
 onOpenChange,
 onChange,
}){
 const [store,setStore]=useState(()=>local()?loadStore():{presets:{},drafts:{}})
 const storeRef=useRef(store)
 const [value,setValue]=useState(()=>({...structuredClone(originalProfile),...(store.drafts[profileId]||store.presets[profileId])}))
 const current=useRef(value),history=useRef([]),panel=useRef(null),visible=useRef(false)
 const [open,setOpen]=useState(false),[undoCount,setUndoCount]=useState(0),[status,setStatus]=useState('Changes preview immediately. Save each model before exporting.')
 const [selectedEmissiveKey,setSelectedEmissiveKey]=useState('')

 useEffect(()=>{visible.current=open;onOpenChange?.(open)},[open,onOpenChange])
 useEffect(()=>{if(local())onChange(value)},[value,onChange])
 useEffect(()=>{
  if(!local())return
  const key=event=>{
   if(event.ctrlKey&&event.shiftKey&&event.code==='KeyL'){
    event.preventDefault();event.stopImmediatePropagation();if(!event.repeat)setOpen(show=>!show)
   }else if(event.key==='Escape'&&visible.current&&panel.current?.contains(event.target)){
    event.preventDefault();event.stopImmediatePropagation();setOpen(false)
   }
  }
  window.addEventListener('keydown',key,true)
  return()=>window.removeEventListener('keydown',key,true)
 },[])

 const persist=next=>{
  storeRef.current=next;setStore(next)
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify(next));return true}
  catch{setStatus('Browser storage unavailable. Current preview still works; keep this viewer open and export saved presets.');return false}
 }
 const remember=()=>{
  history.current.push(structuredClone(current.current))
  if(history.current.length>100)history.current.shift()
  setUndoCount(history.current.length)
 }
 const replace=(next,record=true)=>{
  const checked={...structuredClone(originalProfile),...validateLightingProfile(next)}
  if(JSON.stringify(checked)===JSON.stringify(current.current))return
  if(record)remember()
  current.current=checked;setValue(checked)
  const nextStore={...storeRef.current,drafts:{...storeRef.current.drafts,[profileId]:structuredClone(checked)}}
  persist(nextStore)
 }
 const change=(name,next)=>{
  const patch={...current.current,[name]:next}
  if(name==='shadow'&&next?.enabled&&!current.current.lights)patch.lights=createInitialLights(current.current)
  replace(patch)
 }

 // Materialize V2 dynamic lights on first edit while leaving untouched profiles identical to V1.
 const resolvedLights=value.lights||createInitialLights(value)
 const commitLights=(nextLights,nextSelectedId)=>{
  replace({...current.current,lights:nextLights})
  if(nextSelectedId!==undefined)onSelectLight?.(nextSelectedId)
 }

 const activeLight=resolvedLights.find(light=>light.id===selectedLightId)||resolvedLights[0]||null

 useEffect(()=>{
  if(open&&activeLight&&activeLight.id!==selectedLightId)onSelectLight?.(activeLight.id)
 },[open,activeLight,selectedLightId,onSelectLight])

 const addLight=()=>{
  if(resolvedLights.length>=MAX_LIGHTS){setStatus(`Maximum ${MAX_LIGHTS} lights reached for this model.`);return}
  const num=nextLightIndex(resolvedLights)
  const activeCount=resolvedLights.filter(item=>item.enabled).length
  const created={
   id:`light-${String(num).padStart(2,'0')}-${Date.now().toString(36).slice(-3)}`,
   name:formatLightName(num),
   type:'directional',
   enabled:activeCount<MAX_INITIAL_ACTIVE_LIGHTS,
   color:'#ffffff',
   intensity:2.0,
   position:[3,4,4],
   target:[0,0,0],
   distance:0,
   decay:2,
   angle:0.6,
   penumbra:0.4,
   castShadow:false,
  }
  commitLights([...resolvedLights,created],created.id)
  if(activeCount>=MAX_INITIAL_ACTIVE_LIGHTS)setStatus(`Added ${created.name} disabled (4 active direct lights limit initially; toggle its checkbox to enable).`)
 }

 const duplicateLight=()=>{
  if(!activeLight||resolvedLights.length>=MAX_LIGHTS)return
  const num=nextLightIndex(resolvedLights)
  const copy={
   ...structuredClone(activeLight),
   id:`light-${String(num).padStart(2,'0')}-${Date.now().toString(36).slice(-3)}`,
   name:formatLightName(num),
   position:[round3(clamp(activeLight.position[0]+0.6,-30,30)),activeLight.position[1],round3(clamp(activeLight.position[2]+0.6,-30,30))],
  }
  commitLights([...resolvedLights,copy],copy.id)
 }

 const deleteLight=()=>{
  if(!activeLight)return
  const remaining=resolvedLights.filter(item=>item.id!==activeLight.id)
  commitLights(remaining,remaining[0]?.id??null)
 }

 const updateLight=(id,patch,record=true)=>{
  const list=current.current.lights||createInitialLights(current.current)
  const next=list.map(item=>item.id===id?{...item,...patch}:item)
  replace({...current.current,lights:next},record)
 }

 useEffect(()=>{
  if(!apiRef)return
  // oxlint-disable-next-line react/immutability -- Imperative dev studio bridge ref.
  apiRef.current={
   beginDrag:()=>remember(),
   moveLight:(id,handle,coords)=>updateLight(id,{[handle]:coords},false),
  }
  return()=>{apiRef.current=null}
 })

 const undo=()=>{
  const previous=history.current.pop()
  if(previous)replace(previous,false)
  setUndoCount(history.current.length)
 }
 const save=()=>{
  const drafts={...storeRef.current.drafts};delete drafts[profileId]
  const next={...storeRef.current,drafts,presets:{...storeRef.current.presets,[profileId]:structuredClone(current.current)}}
  if(persist(next))setStatus(`Saved ${profileId} in this browser. Export to keep a portable copy.`)
 }
 const exportAll=()=>{
  const profiles=validateLightingProfiles(Object.fromEntries(lightingModelIds.map(id=>[id,{...modelLightingProfiles[id],...storeRef.current.presets[id]}])))
  const blob=new Blob([JSON.stringify(profiles,null,2)+'\n'],{type:'application/json'})
  const url=URL.createObjectURL(blob),anchor=document.createElement('a')
  anchor.href=url;anchor.download='lighting-profiles.json';anchor.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
  setStatus('Exported all 12 source/saved presets. Unsaved drafts are excluded.')
 }

 if(!local()||!open)return null

 const saved=store.presets[profileId]||originalProfile
 const dirty=JSON.stringify(value)!==JSON.stringify(saved)
 const shadow={...defaultShadowSettings,...value.shadow}
 const ssao={...defaultSsaoSettings,...value.ssao}
 const bloom={...defaultBloomSettings,...value.bloom}
 const emissiveOverrides=value.emissiveOverrides||{}
 const activeMeshKey=selectedEmissiveKey||(modelMeshes[0]?.key??'')
 const activeEmissive=activeMeshKey?emissiveOverrides[activeMeshKey]:null
 const activeCount=resolvedLights.filter(item=>item.enabled).length
 const spherical=activeLight?sphericalFromLight(activeLight.position,activeLight.type==='point'?[0,0,0]:activeLight.target):{radius:5,azimuth:0,elevation:30}

 return <aside className="lighting-studio" ref={panel} aria-label="Development lighting studio" onKeyDown={event=>event.stopPropagation()}>
  <header><div><strong>Artist Lighting Studio V2</strong><span>{profileId} · {dirty?'Unsaved draft':'Saved / source preset'}</span></div><button type="button" onClick={()=>setOpen(false)} aria-label="Close lighting studio">×</button></header>
  <div className="lighting-studio-body">
   <p className="lighting-studio-note">Local dev only · Ctrl + Shift + L. Click 3D gizmos to drag lights or targets; orbit locks automatically while dragging.</p>

   <details open>
    <summary>Dynamic Lights ({resolvedLights.length} total · {activeCount} active)</summary>
    <label className="lighting-studio-check"><input type="checkbox" checked={showGizmos} onChange={event=>onShowGizmosChange?.(event.target.checked)}/>Show 3D light gizmos</label>
    <div className="lighting-studio-toolbar">
     <button type="button" onClick={addLight} disabled={resolvedLights.length>=MAX_LIGHTS}>+ Add Light</button>
     <button type="button" onClick={duplicateLight} disabled={!activeLight||resolvedLights.length>=MAX_LIGHTS}>Duplicate</button>
     <button type="button" onClick={deleteLight} disabled={!activeLight}>Delete</button>
    </div>
    <div className="lighting-studio-list">
     {resolvedLights.map(light=><div key={light.id} className={`lighting-studio-light-row${activeLight?.id===light.id?' selected':''}`}>
      <input type="checkbox" aria-label={`Enable ${light.name}`} checked={light.enabled} onChange={event=>updateLight(light.id,{enabled:event.target.checked})}/>
      <button type="button" className="lighting-studio-light-select" onClick={()=>onSelectLight?.(light.id)}>
       <span className="lighting-studio-swatch" style={{background:light.color}}/>
       <span>{light.name}</span>
       <span className="lighting-studio-badge">{light.type}{light.castShadow?' · S':''}</span>
      </button>
     </div>)}
    </div>

    {activeLight&&<div className="lighting-studio-subcard">
     <div className="lighting-studio-subhead"><span>{activeLight.name}</span><span>{activeLight.enabled?'Active':'Muted'}</span></div>
     <label className="lighting-studio-select">Light type<select value={activeLight.type} onChange={event=>updateLight(activeLight.id,{type:event.target.value})}>{lightTypeNames.map(type=><option key={type} value={type}>{type[0].toUpperCase()+type.slice(1)}</option>)}</select></label>
     <label className="lighting-studio-color"><span>Color</span><input type="color" value={activeLight.color} onChange={event=>updateLight(activeLight.id,{color:event.target.value})}/><code>{activeLight.color}</code></label>
     <NumberControl label="Intensity" value={activeLight.intensity} max={20} step={0.05} onChange={next=>updateLight(activeLight.id,{intensity:next})}/>

     <NumberControl label="Horizontal rotation (°)" value={spherical.azimuth} min={-180} max={180} step={1} onChange={az=>updateLight(activeLight.id,{position:positionFromSpherical(activeLight.type==='point'?[0,0,0]:activeLight.target,spherical.radius,az,spherical.elevation)})}/>
     <NumberControl label="Vertical rotation (°)" value={spherical.elevation} min={-89} max={89} step={1} onChange={el=>updateLight(activeLight.id,{position:positionFromSpherical(activeLight.type==='point'?[0,0,0]:activeLight.target,spherical.radius,spherical.azimuth,el)})}/>

     {['X','Y','Z'].map((axis,index)=><NumberControl key={axis} label={`Position ${axis}`} value={activeLight.position[index]} min={-30} max={30} step={0.1} onChange={next=>updateLight(activeLight.id,{position:activeLight.position.map((n,i)=>i===index?next:n)})}/>)}

     {(activeLight.type==='directional'||activeLight.type==='spot')&&<>
      <div className="lighting-studio-row-2">
       <button type="button" aria-pressed={gizmoHandleMode==='position'} onClick={()=>onGizmoHandleModeChange?.('position')}>Gizmo: Move Light</button>
       <button type="button" aria-pressed={gizmoHandleMode==='target'} onClick={()=>onGizmoHandleModeChange?.('target')}>Gizmo: Move Target</button>
      </div>
      {['X','Y','Z'].map((axis,index)=><NumberControl key={`t-${axis}`} label={`Target ${axis}`} value={activeLight.target[index]} min={-30} max={30} step={0.1} onChange={next=>updateLight(activeLight.id,{target:activeLight.target.map((n,i)=>i===index?next:n)})}/>)}
     </>}

     {activeLight.type==='spot'&&<>
      <NumberControl label="Spot angle (rad)" value={activeLight.angle} min={0.05} max={1.5} step={0.01} onChange={next=>updateLight(activeLight.id,{angle:next})}/>
      <NumberControl label="Spot penumbra" value={activeLight.penumbra} min={0} max={1} step={0.01} onChange={next=>updateLight(activeLight.id,{penumbra:next})}/>
     </>}
     {(activeLight.type==='point'||activeLight.type==='spot')&&<>
      <NumberControl label="Distance (0=infinite)" value={activeLight.distance} min={0} max={100} step={0.5} onChange={next=>updateLight(activeLight.id,{distance:next})}/>
      <NumberControl label="Decay" value={activeLight.decay} min={0} max={4} step={0.05} onChange={next=>updateLight(activeLight.id,{decay:next})}/>
     </>}
     <label className="lighting-studio-check"><input type="checkbox" checked={activeLight.castShadow} onChange={event=>updateLight(activeLight.id,{castShadow:event.target.checked})}/>Cast real-time shadow from this light</label>
    </div>}
   </details>

   <details open>
    <summary>Real-Time Model Shadows</summary>
    <label className="lighting-studio-check"><input type="checkbox" checked={shadow.enabled} onChange={event=>change('shadow',{...shadow,enabled:event.target.checked})}/>Enable model self-shadowing</label>
    <label className="lighting-studio-select">Shadow quality<select value={shadow.quality} disabled={!shadow.enabled} onChange={event=>change('shadow',{...shadow,quality:event.target.value})}>{shadowQualityNames.map(q=><option key={q} value={q}>{q.toUpperCase()}</option>)}</select></label>
    <NumberControl label="Shadow softness" value={shadow.softness} min={0} max={10} step={0.1} disabled={!shadow.enabled} onChange={next=>change('shadow',{...shadow,softness:next})}/>
    <NumberControl label="Shadow intensity" value={shadow.intensity} min={0} max={1} step={0.01} disabled={!shadow.enabled} onChange={next=>change('shadow',{...shadow,intensity:next})}/>
    <NumberControl label="Shadow bias" value={shadow.bias} min={-0.01} max={0.01} step={0.0001} disabled={!shadow.enabled} onChange={next=>change('shadow',{...shadow,bias:next})}/>
    <NumberControl label="Normal bias (acne guard)" value={shadow.normalBias} min={0} max={0.1} step={0.001} disabled={!shadow.enabled} onChange={next=>change('shadow',{...shadow,normalBias:next})}/>
    <NumberControl label="Ground contact shadow opacity" value={value.shadowIntensity} max={1} onChange={next=>change('shadowIntensity',next)}/>
   </details>

   <details>
    <summary>Exposure, Contrast, Saturation & Environment</summary>
    <NumberControl label="Exposure" value={value.exposure} min={0.1} max={3} onChange={next=>change('exposure',next)}/>
    <NumberControl label="Contrast" value={value.contrast??1} min={0} max={2} step={0.01} onChange={next=>change('contrast',next)}/>
    <NumberControl label="Saturation" value={value.saturation??1} min={0} max={2} step={0.01} onChange={next=>change('saturation',next)}/>
    <NumberControl label="Ambient intensity" value={value.ambient} onChange={next=>change('ambient',next)}/>
    <NumberControl label="Environment reflections" value={value.environment} max={3} onChange={next=>change('environment',next)}/>
    <NumberControl label="Environment blur" value={value.environmentBlur??0.04} max={0.5} step={0.01} onChange={next=>change('environmentBlur',next)}/>
    <label className="lighting-studio-color"><span>Background</span><input type="color" value={value.background} onChange={event=>change('background',event.target.value)}/><code>{value.background}</code></label>
    <label className="lighting-studio-select">Tone mapping<select value={value.toneMapping} onChange={event=>change('toneMapping',event.target.value)}>{toneMappingNames.map(name=><option key={name} value={name}>{name.toUpperCase()}</option>)}</select></label>
   </details>

   <details>
    <summary>Ambient Occlusion (SSAO)</summary>
    <label className="lighting-studio-check"><input type="checkbox" checked={ssao.enabled} onChange={event=>change('ssao',{...ssao,enabled:event.target.checked})}/>SSAO ON / OFF</label>
    <NumberControl label="AO intensity" value={ssao.intensity} min={0} max={2} step={0.01} disabled={!ssao.enabled} onChange={next=>change('ssao',{...ssao,intensity:next})}/>
    <NumberControl label="AO radius" value={ssao.radius} min={0.01} max={2} step={0.01} disabled={!ssao.enabled} onChange={next=>change('ssao',{...ssao,radius:next})}/>
    <label className="lighting-studio-select">AO quality<select value={ssao.quality} disabled={!ssao.enabled} onChange={event=>change('ssao',{...ssao,quality:event.target.value})}>{ssaoQualityNames.map(q=><option key={q} value={q}>{q.toUpperCase()}</option>)}</select></label>
   </details>

   <details>
    <summary>Post-Processing — Bloom & Emissive</summary>
    <label className="lighting-studio-check"><input type="checkbox" checked={bloom.enabled} onChange={event=>change('bloom',{...bloom,enabled:event.target.checked})}/>Bloom ON / OFF</label>
    <NumberControl label="Bloom intensity" value={bloom.intensity} min={0} max={3} step={0.02} disabled={!bloom.enabled} onChange={next=>change('bloom',{...bloom,intensity:next})}/>
    <NumberControl label="Bloom threshold" value={bloom.threshold} min={0} max={2} step={0.02} disabled={!bloom.enabled} onChange={next=>change('bloom',{...bloom,threshold:next})}/>
    <NumberControl label="Bloom radius" value={bloom.radius} min={0} max={1} step={0.01} disabled={!bloom.enabled} onChange={next=>change('bloom',{...bloom,radius:next})}/>
    <label className="lighting-studio-check"><input type="checkbox" checked={bloom.selective} disabled={!bloom.enabled} onChange={event=>change('bloom',{...bloom,selective:event.target.checked})}/>Selective bloom (emissive meshes only)</label>

    <div className="lighting-studio-subcard">
     <div className="lighting-studio-subhead"><span>Opt-in Mesh Emissive</span><span>{Object.keys(emissiveOverrides).length} overridden</span></div>
     <label className="lighting-studio-select">Mesh<select value={activeMeshKey} onChange={event=>setSelectedEmissiveKey(event.target.value)}>
      {modelMeshes.map(item=><option key={item.key} value={item.key}>{item.name}{emissiveOverrides[item.key]?' ★':''}</option>)}
     </select></label>
     {activeMeshKey&&<>
      <label className="lighting-studio-check"><input type="checkbox" checked={Boolean(activeEmissive)} onChange={event=>{
       const next={...emissiveOverrides}
       if(event.target.checked)next[activeMeshKey]={color:'#ffaa33',intensity:1.5}
       else delete next[activeMeshKey]
       change('emissiveOverrides',next)
      }}/>Enable emissive override on selected mesh</label>
      {activeEmissive&&<>
       <label className="lighting-studio-color"><span>Emissive color</span><input type="color" value={activeEmissive.color} onChange={event=>change('emissiveOverrides',{...emissiveOverrides,[activeMeshKey]:{...activeEmissive,color:event.target.value}})}/><code>{activeEmissive.color}</code></label>
       <NumberControl label="Emissive intensity" value={activeEmissive.intensity} min={0} max={10} step={0.05} onChange={next=>change('emissiveOverrides',{...emissiveOverrides,[activeMeshKey]:{...activeEmissive,intensity:next}})}/>
      </>}
     </>}
    </div>
   </details>

   <details>
    <summary>Optional Material Overrides</summary>
    <p className="lighting-studio-note">Off preserves original paint and maps. Enabling a channel explicitly overrides that channel for this model’s PBR materials.</p>
    {['roughness','metalness'].map(channel=><div key={channel}>
     <label className="lighting-studio-check"><input type="checkbox" checked={value[channel]!=null} onChange={event=>change(channel,event.target.checked?0.5:null)}/>Override {channel==='metalness'?'metallic value':'roughness'}</label>
     <NumberControl label={channel==='metalness'?'Metallic value':'Material roughness'} value={value[channel]??0.5} disabled={value[channel]==null} max={1} onChange={next=>change(channel,next)}/>
    </div>)}
   </details>

   <div className="lighting-studio-actions">
    <button type="button" onClick={save}>Save model preset</button>
    <button type="button" onClick={undo} disabled={!undoCount}>Undo ({undoCount})</button>
    <button type="button" onClick={()=>replace(structuredClone(originalProfile))}>Reset to Original</button>
    <button type="button" onClick={()=>replace({...structuredClone(originalProfile),...store.presets[profileId]})}>Restore saved</button>
    <button type="button" onClick={exportAll}>Export all 12 profiles</button>
   </div>
   <p role="status" className="lighting-studio-note">{status}</p>
   <details><summary>Apply finalized JSON to source</summary><p className="lighting-studio-note">Save each model, export, then run from the project folder:</p><code className="lighting-studio-command">node scripts/apply-lighting-presets.mjs "path/to/lighting-profiles.json"</code><p className="lighting-studio-note">Writes only src/modelLightingPresets.json with a backup. Never builds or touches dist.</p></details>
  </div>
 </aside>
}
