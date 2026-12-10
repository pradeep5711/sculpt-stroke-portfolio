import {useCallback,useEffect,useLayoutEffect,useMemo,useRef} from 'react'
import {TransformControls} from '@react-three/drei'
import * as THREE from 'three'

const clampCoord=value=>Number(Math.min(30,Math.max(-30,value)).toFixed(3))
const MODEL_AXIS=new THREE.Vector3(0,-1,0)

function AimLine({from,to,color,selected,dimmed}){
 const [fx,fy,fz]=from,[tx,ty,tz]=to
 const geometry=useMemo(()=>{
  const line=new THREE.BufferGeometry()
  line.setAttribute('position',new THREE.Float32BufferAttribute([fx,fy,fz,tx,ty,tz],3))
  return line
 },[fx,fy,fz,tx,ty,tz])
 useEffect(()=>()=>geometry.dispose(),[geometry])
 return <line geometry={geometry} userData={{isDiagnosticGizmo:true}} renderOrder={10} frustumCulled={false}>
  <lineBasicMaterial color={color} transparent opacity={selected?0.9:dimmed?0.18:0.4} depthTest={false} depthWrite={false}/>
 </line>
}

// The marker sphere is deliberately drawn without depth testing so it stays
// visible and clickable even when the sculpture is between it and the camera.
// A larger transparent sphere widens the hit area without changing the look.
function LightMarker({light,selected,onSelect}){
 const dimmed=!light.enabled
 const hasTarget=light.type==='directional'||light.type==='spot'
 const aimQuaternion=useMemo(()=>{
  const dir=new THREE.Vector3(
   (light.target?.[0]??0)-light.position[0],
   (light.target?.[1]??0)-light.position[1],
   (light.target?.[2]??0)-light.position[2],
  )
  if(dir.lengthSq()<1e-6)dir.copy(MODEL_AXIS)
  else dir.normalize()
  return new THREE.Quaternion().setFromUnitVectors(MODEL_AXIS,dir)
 },[light.position,light.target])
 const selectPosition=event=>{event.stopPropagation();onSelect(light.id,'position')}
 const selectTarget=event=>{event.stopPropagation();onSelect(light.id,'target')}

 return <group userData={{isDiagnosticGizmo:true}}>
  <group position={light.position} userData={{isDiagnosticGizmo:true}}>
   <mesh userData={{isDiagnosticGizmo:true}} onPointerDown={selectPosition} onClick={selectPosition} renderOrder={30} frustumCulled={false}>
    <sphereGeometry args={[selected?0.24:0.19,20,14]}/>
    <meshBasicMaterial color={light.color} wireframe={dimmed} transparent opacity={dimmed?0.45:1} depthTest={false} depthWrite={false}/>
   </mesh>
   <mesh userData={{isDiagnosticGizmo:true}} onPointerDown={selectPosition} onClick={selectPosition} renderOrder={29} frustumCulled={false}>
    <sphereGeometry args={[0.34,16,12]}/>
    <meshBasicMaterial transparent opacity={0.001} depthTest={false} depthWrite={false}/>
   </mesh>
   {selected&&<mesh userData={{isDiagnosticGizmo:true}} renderOrder={31} frustumCulled={false}>
    <sphereGeometry args={[0.3,18,12]}/>
    <meshBasicMaterial color="#ffd873" wireframe transparent opacity={0.85} depthTest={false} depthWrite={false}/>
   </mesh>}
   {hasTarget&&<mesh quaternion={aimQuaternion} userData={{isDiagnosticGizmo:true}} renderOrder={30} frustumCulled={false}>
    <coneGeometry args={[light.type==='spot'?0.18:0.12,0.38,12,1,true]}/>
    <meshBasicMaterial color={light.color} wireframe transparent opacity={dimmed?0.3:0.7} depthTest={false} depthWrite={false}/>
   </mesh>}
  </group>
  {hasTarget&&<>
   <AimLine from={light.position} to={light.target||[0,0,0]} color={light.color} selected={selected} dimmed={dimmed}/>
   <mesh
    position={light.target||[0,0,0]}
    userData={{isDiagnosticGizmo:true}}
    onPointerDown={selectTarget}
    onClick={selectTarget}
    renderOrder={30}
    frustumCulled={false}
   >
    <octahedronGeometry args={[selected?0.19:0.14,0]}/>
    <meshBasicMaterial color={selected?'#ffd873':'#ffffff'} wireframe={false} transparent opacity={selected?0.95:0.6} depthTest={false} depthWrite={false}/>
   </mesh>
  </>}
 </group>
}

export default function LightGizmos({lights,selectedId,handleMode,visible,orbitControls,onSelect,onDragStart,onDragEnd,onMove}){
 // A concrete Object3D rather than a ref object: TransformControls attaches to
 // the actual node, so there is no mount-order/ref timing window where it can
 // attach to null and then never re-attach.
 const proxy=useMemo(()=>new THREE.Object3D(),[])
 const transformRef=useRef(null)
 const draggingRef=useRef(false)
 const orbitDisabledRef=useRef(false)
 const dragRef=useRef({id:null,handle:'position'})
 const coordsRef=useRef([0,0,0])
 const selected=lights?.find(light=>light.id===selectedId)||null
 const activeHandle=selected&&(selected.type==='directional'||selected.type==='spot')&&handleMode==='target'?'target':'position'
 const coords=selected?(activeHandle==='target'?(selected.target||[0,0,0]):selected.position):[0,0,0]
 const [cx,cy,cz]=coords

 useLayoutEffect(()=>{coordsRef.current=[cx,cy,cz]},[cx,cy,cz])

 // Keep the drag target current without relying on a stale render closure.
 useLayoutEffect(()=>{
  dragRef.current={id:selected?.id??null,handle:activeHandle}
 },[selected?.id,activeHandle])

 // Sync the proxy from the authoritative profile whenever the user is not
 // actively dragging. This is what makes manual XYZ edits move the gizmo.
 useLayoutEffect(()=>{
  if(draggingRef.current)return
  proxy.position.set(cx,cy,cz)
 },[proxy,cx,cy,cz,selected?.id,activeHandle])

 const setOrbitEnabled=useCallback(value=>{
  const orbit=orbitControls?.current
  if(!orbit)return
  // oxlint-disable-next-line react/immutability -- OrbitControls.enabled is imperative Three.js control state.
  orbit.enabled=value
  if(value)orbitDisabledRef.current=false
  else orbitDisabledRef.current=true
 },[orbitControls])

 useEffect(()=>{
  const control=transformRef.current
  if(!control)return
  const onDraggingChanged=event=>{
   draggingRef.current=Boolean(event.value)
   setOrbitEnabled(!event.value)
  }
  control.addEventListener('dragging-changed',onDraggingChanged)
  return()=>{
   control.removeEventListener('dragging-changed',onDraggingChanged)
   draggingRef.current=false
   // Never leave the viewer's orbit disabled if the gizmo unmounts mid-drag.
   if(orbitDisabledRef.current)setOrbitEnabled(true)
  }
 },[orbitControls,selected?.id,activeHandle,visible,setOrbitEnabled])

 const beginDrag=()=>{
  draggingRef.current=true
  setOrbitEnabled(false)
  onDragStart?.()
 }
 const endDrag=()=>{
  draggingRef.current=false
  setOrbitEnabled(true)
  // Snap back to the validated profile values (handles clamping/drift).
  proxy.position.set(coordsRef.current[0],coordsRef.current[1],coordsRef.current[2])
  onDragEnd?.()
 }

 if(!import.meta.env.DEV||!visible||!lights?.length)return null

 return <group userData={{isDiagnosticGizmo:true}}>
  {lights.map(light=><LightMarker key={light.id} light={light} selected={light.id===selectedId} onSelect={onSelect}/>)}
  <primitive object={proxy} userData={{isDiagnosticGizmo:true}}/>
  {selected&&<TransformControls
   ref={transformRef}
   object={proxy}
   mode="translate"
   space="world"
   size={0.85}
   onMouseDown={beginDrag}
   onMouseUp={endDrag}
   onObjectChange={()=>{
    const {id,handle}=dragRef.current
    if(!id)return
    const p=proxy.position
    onMove(id,handle,[clampCoord(p.x),clampCoord(p.y),clampCoord(p.z)])
   }}
  />}
 </group>
}
