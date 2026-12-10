import {useLayoutEffect,useMemo} from 'react'
import {useFrame,useThree} from '@react-three/fiber'
import * as THREE from 'three'

function deadpoolClipPlanes(camera,center,radius){
 const distance=camera.position.distanceTo(center)
 // Keep the near plane safely before the enclosing sphere, rather than an
 // unnecessarily tiny fixed near plane that wastes precision at costume seams.
 const near=Math.max(0.001,Math.max(0,distance-radius)*0.80)
 return {near,far:Math.max(near+1,distance+Math.max(radius*2,8))}
}

export default function DeadpoolDepthPrecision({bounds}){
 const {camera}=useThree()
 const sphere=useMemo(()=>bounds.getBoundingSphere(new THREE.Sphere()),[bounds])
 useLayoutEffect(()=>{
  const near=camera.near,far=camera.far
  return()=>{camera.near=near;camera.far=far;camera.updateProjectionMatrix()}
 },[camera])
 useFrame(()=>{
  const {near,far}=deadpoolClipPlanes(camera,sphere.center,sphere.radius)
  // oxlint-disable-next-line react/immutability -- Three.js camera projection is imperative scene state.
  if(Math.abs(camera.near-near)>1e-5||Math.abs(camera.far-far)>1e-5){camera.near=near;camera.far=far;camera.updateProjectionMatrix()}
 })
 return null
}
