import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react'
import {useFrame,useThree} from '@react-three/fiber'
import * as THREE from 'three'
import './TargetViewerDiagnostics.css'

export const diagnosticTarget=id=>id==='spore-king'||id==='doctor-doom'
export function useTargetViewerDiagnostics(id,effectsMode='approved'){
 const enabled=diagnosticTarget(id)&&(import.meta.env.DEV||new URLSearchParams(location.search).get('viewerDebug')==='1')
 const [plain,setPlain]=useState(false),[events,setEvents]=useState([])
 const mode=useRef('approved'),started=useRef(performance.now()),shaderError=useRef(false)
 mode.current=plain?'plain':effectsMode
 const record=useCallback((stage,status,data={})=>{
  if(!enabled)return
  if(stage==='shader'&&status==='failed')shaderError.current=true
  const event={stage,status,data,mode:mode.current,ms:Math.round(performance.now()-started.current)}
  console.info('[Viewer diagnostic]',id,event)
  setEvents(previous=>[...previous.slice(-119),event])
 },[enabled,id])
 useEffect(()=>{if(enabled)record('diagnostic-session','started',{model:id,href:location.href,userAgent:navigator.userAgent})},[enabled,id,record])
 return {enabled,plain:enabled&&plain,setPlain,shaderError,record:enabled?record:undefined,events}
}

export function TargetViewerDiagnosticsPanel({diagnostics,modelId,modelUrl,error,safeEffects=false,onToggleFullEffects}){
 const {enabled,plain,setPlain,events}=diagnostics
 if(!enabled)return null
 const stages=['webgl-context','download','meshopt','decode','scene-attachment','camera','lighting','shader','post-processing','mesh-draw','rendered-frame']
 const currentMode=plain?'plain':safeEffects?'safe':'approved'
 const latest=stage=>events.filter(e=>(e.mode===currentMode||['download','meshopt','decode','camera','scene-attachment'].includes(stage))&&e.stage===stage).at(-1)
 const exportReport=()=>{
  const blob=new Blob([JSON.stringify({modelId,modelUrl,error,events},null,2)],{type:'application/json'})
  const url=URL.createObjectURL(blob),a=document.createElement('a')
  a.href=url;a.download=`${modelId}-viewer-diagnostics.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 return <details className="target-viewer-diagnostics" open>
  <summary>Temporary viewer diagnostics — {modelId}</summary>
  <div className="diagnostic-actions"><button type="button" onClick={()=>setPlain(!plain)}>{plain?'Return to approved pipeline':'Use plain render (bypass effects)'}</button><button type="button" disabled={plain} onClick={onToggleFullEffects}>{safeEffects?'Test full post-processing':'Return to safe rendering'}</button><button type="button" onClick={exportReport}>Export JSON</button></div>
  <p>Mode: {plain?'PLAIN — original imported materials; neutral lights; no custom paint, environment or post-processing':safeEffects?'SAFE — saved lighting and materials; bloom/SSAO/color grading bypassed':'APPROVED — unchanged saved profile'}. GPU submission is not visual approval.</p>
  {error&&<p role="alert">Viewer error: {error}</p>}
  <ol>{stages.map(stage=>{const event=latest(stage);return <li key={stage}><details><summary>{stage}: {event?`${event.status} (${event.ms}ms)`:'waiting'}</summary>{event&&<pre>{JSON.stringify(event.data,null,2)}</pre>}</details></li>})}</ol>
 </details>
}

export function DiagnosticPlainLighting({record}){
 const {gl,scene}=useThree()
 useLayoutEffect(()=>{
  const old={toneMapping:gl.toneMapping,exposure:gl.toneMappingExposure,environment:scene.environment,intensity:scene.environmentIntensity,shadow:gl.shadowMap.enabled}
  gl.toneMapping=THREE.NoToneMapping;gl.toneMappingExposure=1;scene.environment=null;scene.environmentIntensity=0;gl.shadowMap.enabled=false
  record('lighting','initialized',{mode:'plain',ambient:1,key:2,environment:false,toneMapping:'none'})
  record('post-processing','bypassed',{bloom:false,ssao:false,colorGrade:false,materialOverrides:false})
  return()=>{gl.toneMapping=old.toneMapping;gl.toneMappingExposure=old.exposure;scene.environment=old.environment;scene.environmentIntensity=old.intensity;gl.shadowMap.enabled=old.shadow}
 },[gl,scene,record])
 useFrame(()=>{gl.toneMapping=THREE.NoToneMapping;gl.toneMappingExposure=1;scene.environment=null;scene.environmentIntensity=0;gl.shadowMap.enabled=false},-1)
 return <><ambientLight intensity={1}/><directionalLight position={[4,5,6]} intensity={2}/></>
}

export function DiagnosticsSceneProbe({record,ready,plain,postProcessingActive,profile,shaderError}){
 const {gl,scene,camera}=useThree()
 const observed=useRef({draws:0,submitted:false,shaderFailed:false,frames:0})
 useLayoutEffect(()=>{
  const context=gl.getContext()
  record('webgl-context','initialized',{lost:context.isContextLost(),webglVersion:context.getParameter(context.VERSION),renderer:context.getParameter(context.RENDERER),dpr:gl.getPixelRatio(),drawingBuffer:[context.drawingBufferWidth,context.drawingBufferHeight]})
  const lost=()=>record('webgl-context','lost'),restored=()=>record('webgl-context','restored')
  gl.domElement.addEventListener('webglcontextlost',lost);gl.domElement.addEventListener('webglcontextrestored',restored)
  const previous=gl.debug.onShaderError
  const reportShaderError=(ctx,program,vertex,fragment)=>{
   observed.current.shaderFailed=true
   shaderError.current=true
   record('shader','failed',{program:ctx.getProgramInfoLog(program),vertex:ctx.getShaderInfoLog(vertex),fragment:ctx.getShaderInfoLog(fragment)})
   previous?.(ctx,program,vertex,fragment)
  }
  if(!postProcessingActive)gl.debug.onShaderError=reportShaderError
  return()=>{
   gl.domElement.removeEventListener('webglcontextlost',lost);gl.domElement.removeEventListener('webglcontextrestored',restored)
   if(gl.debug.onShaderError===reportShaderError)gl.debug.onShaderError=previous
  }
 },[gl,scene,plain,record,postProcessingActive,shaderError])
 useEffect(()=>{
  if(plain)return
  let count=0;scene.traverseVisible(n=>{if(n.isLight)count++})
  record('lighting','initialized',{directLightCount:count,exposure:gl.toneMappingExposure,toneMapping:gl.toneMapping,environment:!!scene.environment,profileExposure:profile.exposure})
 },[gl,scene,plain,record,profile.exposure])
 useLayoutEffect(()=>{
  if(!ready)return
  const state=observed.current
  state.draws=0;state.frames=0;state.submitted=false;state.shaderFailed=false;shaderError.current=false
  const restores=[]
  scene.traverseVisible(mesh=>{
   if(!mesh.isMesh||!mesh.userData.viewerDiagnosticModel)return
   const original=mesh.onAfterRender
   const reportDraw=function(...args){
    original?.apply(this,args)
    state.draws++
    if(state.draws===1)record('mesh-draw','submitted',{mesh:mesh.name,material:Array.isArray(mesh.material)?mesh.material.map(m=>m.type):mesh.material.type})
   }
   mesh.onAfterRender=reportDraw
   restores.push(()=>{if(mesh.onAfterRender===reportDraw)mesh.onAfterRender=original})
  })
  return()=>restores.forEach(restore=>restore())
 },[ready,scene,plain,record,shaderError])
 // Priority 2 runs after the existing composer. In plain/no-effects mode this
 // probe owns the normal render explicitly; no second composer is introduced.
 useFrame(()=>{
  if(!ready)return
  const state=observed.current
  try{
   if(!postProcessingActive)gl.render(scene,camera)
   if(state.submitted)return
   state.frames++
   const context=gl.getContext(),error=context.getError()
   if(error!==context.NO_ERROR||context.isContextLost()){
    state.submitted=true;record('rendered-frame','failed',{webglError:error,contextLost:context.isContextLost(),meshDraws:state.draws});return
   }
   if(state.shaderFailed||shaderError.current){state.submitted=true;record('rendered-frame','failed',{reason:'Shader compilation failed; see shader stage.'});return}
   if(state.draws===0){if(state.frames===60){state.submitted=true;record('rendered-frame','waiting',{reason:'No model mesh submitted in 60 frames; check attachment, frustum and visibility.'})}return}
   // Sample just nine pixels once, in the same frame. Export numeric evidence,
   // not an image, and do not equate GL success with a visibly correct model.
   const pixels=[];const pixel=new Uint8Array(4)
   for(const x of [.2,.5,.8])for(const y of [.2,.5,.8]){context.readPixels(Math.floor((context.drawingBufferWidth-1)*x),Math.floor((context.drawingBufferHeight-1)*y),1,1,context.RGBA,context.UNSIGNED_BYTE,pixel);pixels.push([...pixel])}
   const readError=context.getError()
   state.submitted=true
   record('shader','compiled',{note:'No shader compilation callback reported an error.'})
   record('rendered-frame',readError===context.NO_ERROR?'submitted':'failed',{meshDraws:state.draws,calls:gl.info.render.calls,triangles:gl.info.render.triangles,samplePixels:pixels,readbackError:readError,note:'GPU submission/readback only; manual visibility confirmation required.'})
  }catch(error){state.submitted=true;record('rendered-frame','failed',{message:error.message})}
 },2)
 return null
}
