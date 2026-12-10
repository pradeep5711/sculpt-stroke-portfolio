import {useEffect,useState} from 'react'
import './DeadpoolDiagnostics.css'

const DEADPOOL_DIAGNOSTIC_MODES=[
 {id:'original-glb',label:'Original GLB materials',detail:'GLTFLoader PBR only · no COLOR_1 shader · viewer-generated normals'},
 {id:'unlit-color0',label:'Unlit COLOR_0 vertex colors',detail:'MeshBasicMaterial · raw COLOR_0 · no lights or tone mapping'},
 {id:'neutral-clay',label:'Neutral matte clay',detail:'Matte #b8b2a8 · no COLOR_0/COLOR_1 · surface form only'},
 {id:'nomad',label:'Current Nomad-compatible mode',detail:'Active viewer pipeline · COLOR_0 + COLOR_1 layer paint · studio overrides'},
]

const isDev=import.meta.env.DEV
const materialSummary=entry=>{
 const name=entry.materialName?`“${entry.materialName}”`:'(unnamed)'
 const roughness=entry.roughness==null?'—':Number(entry.roughness).toFixed(3)
 const metalness=entry.metalness==null?'—':Number(entry.metalness).toFixed(3)
 return `${entry.materialType||'Material'} ${name} · roughness ${roughness} · metalness ${metalness}`
}

export default function DeadpoolDiagnostics({meshes,mode,isolatedId,onModeChange,onIsolateChange}){
 const [collapsed,setCollapsed]=useState(false)

 useEffect(()=>{
  if(!isDev)return
  const onKeyDown=event=>{
   if(event.ctrlKey&&event.shiftKey&&event.code==='KeyD'){
    event.preventDefault();event.stopImmediatePropagation()
    if(!event.repeat)setCollapsed(value=>!value)
   }
  }
  window.addEventListener('keydown',onKeyDown,true)
  return()=>window.removeEventListener('keydown',onKeyDown,true)
 },[])

 if(!isDev)return null

 const activeIndex=isolatedId==null?-1:meshes.findIndex(entry=>entry.id===isolatedId)
 const activeMesh=activeIndex>=0?meshes[activeIndex]:null
 const activeMode=DEADPOOL_DIAGNOSTIC_MODES.find(item=>item.id===mode)
 const stepIsolation=delta=>{
  if(!meshes.length)return
  if(activeIndex<0){
   onIsolateChange(delta>0?meshes[0].id:meshes[meshes.length-1].id)
   return
  }
  const nextIndex=(activeIndex+delta+meshes.length)%meshes.length
  onIsolateChange(meshes[nextIndex].id)
 }

 return <aside className={`deadpool-diag${collapsed?' collapsed':''}`} aria-label="Development Deadpool material diagnostics" onKeyDown={event=>event.stopPropagation()}>
  <header>
   <div>
    <strong>Deadpool Diagnostics</strong>
    <span>Dev only · Ctrl+Shift+D · {activeMesh?`Isolated: ${activeMesh.name}`:`All ${meshes.length} meshes`}</span>
   </div>
   <button type="button" onClick={()=>setCollapsed(value=>!value)} aria-label={collapsed?'Expand diagnostics':'Collapse diagnostics'}>
    {collapsed?'Open':'Hide'}
   </button>
  </header>
  {!collapsed&&<div className="deadpool-diag-body">
   <p className="deadpool-diag-note">Temporary runtime inspection only. GLB geometry, saved presets and production rendering are untouched.</p>
   <p className="deadpool-diag-active">Rendering: <strong>{activeMode?.label??mode}</strong></p>
   <div className="deadpool-diag-modes" role="group" aria-label="Diagnostic rendering modes">
    {DEADPOOL_DIAGNOSTIC_MODES.map(item=><button key={item.id} type="button" className="deadpool-diag-mode" aria-pressed={mode===item.id} onClick={()=>onModeChange(item.id)}>
     <span>{item.label}</span>
     <small>{item.detail}</small>
    </button>)}
   </div>
   <p className="deadpool-diag-note">The source GLB has no NORMAL accessors, so every mode keeps the viewer-generated smooth normals. Only the material pipeline changes.</p>
   <div className="deadpool-diag-section">
    <div className="deadpool-diag-section-head">
     <span>Individual costume mesh isolation</span>
     <span>{activeIndex>=0?`${activeIndex+1}/${meshes.length}`:'All'}</span>
    </div>
    <select aria-label="Isolate Deadpool costume mesh" value={isolatedId??''} onChange={event=>onIsolateChange(event.target.value||null)}>
     <option value="">All visible costume meshes ({meshes.length})</option>
     {meshes.map((entry,index)=><option key={entry.id} value={entry.id}>
      {index+1}. {entry.name} (node {entry.nodeIndex}{entry.morphCount?`, ${entry.morphCount} morph`:''})
     </option>)}
    </select>
    <div className="deadpool-diag-row">
     <button type="button" disabled={!meshes.length} onClick={()=>stepIsolation(-1)}>Prev</button>
     <button type="button" disabled={!meshes.length} onClick={()=>stepIsolation(1)}>Next</button>
     <button type="button" disabled={isolatedId==null} onClick={()=>onIsolateChange(null)}>Show all</button>
    </div>
    {activeMesh&&<div className="deadpool-diag-meta">
     <div>Node {activeMesh.nodeIndex} · {activeMesh.name} · COLOR_0: {activeMesh.hasColor0?'yes':'no'} · COLOR_1: {activeMesh.hasColor1?'yes':'no'} · NORMAL: {activeMesh.hasNormals?'source':'missing (viewer-generated)'}</div>
     <div>{materialSummary(activeMesh)}</div>
     <div>{activeMesh.vertexCount.toLocaleString()} vertices · {activeMesh.triangleCount.toLocaleString()} triangles · {activeMesh.morphCount} morph target{activeMesh.morphCount===1?'':'s'}</div>
    </div>}
   </div>
  </div>}
 </aside>
}
