import { useRef, useEffect, useState, useMemo, Suspense } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Stars, Float, useGLTF, Html, ContactShadows, Sparkles } from '@react-three/drei'
import gsap from 'gsap'
import * as THREE from 'three'
import './App.css'
function Yazhi(){
 const {scene}=useGLTF('/models/yazhi.glb')
 const model=useMemo(()=>{
   const object=scene.clone(true)
object.traverse((child)=>{
 if(child.isMesh){
   child.material=new THREE.MeshStandardMaterial({
     color:'#777b8c',
     metalness:0.22,
     roughness:0.62, flatShading:false
   })
   child.castShadow=true
   child.receiveShadow=true
 }
})
   const box=new THREE.Box3().setFromObject(object)
   const size=box.getSize(new THREE.Vector3())
   const center=box.getCenter(new THREE.Vector3())
   const scale=7.2/Math.max(size.x,size.y,size.z)
   object.scale.multiplyScalar(scale)
   object.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale)
   return object
 },[scene])
 return <group position={[0,0,0]} rotation={[0,0.85,0]}>
   <primitive object={model}/>
 </group>
}
function TemplePillar({position,height=8}){
 return <group position={position}>
   <mesh position={[0,.25,0]}>
     <boxGeometry args={[1.65,.5,1.65]}/>
     <meshStandardMaterial color="#252332" roughness={.95}/>
   </mesh>
   <mesh position={[0,.65,0]}>
     <boxGeometry args={[1.35,.3,1.35]}/>
     <meshStandardMaterial color="#343344" roughness={.9}/>
   </mesh>
   <mesh position={[0,height/2+.7,0]}>
     <cylinderGeometry args={[.48,.65,height,8]}/>
     <meshStandardMaterial color="#262735" roughness={.95}/>
   </mesh>
   {Array.from({length:6},(_,i)=>
     <mesh key={i} position={[0,1.2+i*1.1,0]}>
       <cylinderGeometry args={[.69,.69,.12,8]}/>
       <meshStandardMaterial color="#3c394b" roughness={.85}/>
     </mesh>
   )}
   <mesh position={[0,height+.8,0]}>
     <boxGeometry args={[1.4,.45,1.4]}/>
     <meshStandardMaterial color="#302b3d" roughness={.9}/>
   </mesh>
 </group>
}

function Temple(){
 const stones=useMemo(()=>Array.from({length:48},(_,i)=>({
   x:Math.sin(i*127.1)*10,
   z:-3-Math.abs(Math.cos(i*311.7))*12,
   s:.15+Math.abs(Math.sin(i*74.7))*.65,
   r:i*1.73
 })),[])
 return <group>
   {[-7,-3,1,5,9].map((x,i)=>
     <TemplePillar key={i} position={[x,0,-6]} height={8}/>
   )}
   {[-9,-5,-1,3,7,11].map((x,i)=>
     <TemplePillar key={i} position={[x,0,-13]} height={9}/>
   )}
   <mesh position={[1,9,-6]}>
     <boxGeometry args={[20,.8,1.6]}/>
     <meshStandardMaterial color="#242332" roughness={1}/>
   </mesh>
   <mesh position={[2,4,-17]}>
     <boxGeometry args={[35,12,1]}/>
     <meshStandardMaterial color="#11131f" roughness={1}/>
   </mesh>
   {Array.from({length:9},(_,x)=>
     Array.from({length:9},(_,z)=>
       <mesh key={x+'-'+z} position={[(x-4)*2.5,-.17,(z-6)*2.5]}>
         <boxGeometry args={[2.46,.28,2.46]}/>
         <meshStandardMaterial color={(x+z)%2?'#252432':'#292735'} roughness={.98}/>
       </mesh>
     )
   )}
   {stones.map((s,i)=>
     <mesh key={i} position={[s.x,s.s*.35,s.z]} rotation={[s.r,s.r*.5,0]} scale={[s.s,s.s*.6,s.s]}>
       <dodecahedronGeometry args={[1,0]}/>
       <meshStandardMaterial color="#302d3c" roughness={1}/>
     </mesh>
   )}
   <pointLight position={[0,3,-5]} color="#00d9ff" intensity={65} distance={16}/>
   <pointLight position={[7,4,-7]} color="#923cff" intensity={100} distance={20}/>
   <pointLight position={[-6,2,-9]} color="#5533cc" intensity={50} distance={15}/>
 </group>
}
function World(){
 const group=useRef()
 useFrame(({camera,pointer,clock})=>{
   camera.position.x+=(pointer.x*.35-camera.position.x)*.025
   camera.position.y+=(2.2+pointer.y*.2-camera.position.y)*.025
   camera.lookAt(0,2.15,0)
   if(group.current)
     group.current.rotation.y=Math.sin(clock.elapsedTime*.12)*.035
 })
 return <>
   <color attach="background" args={['#05050d']}/>
   <fog attach="fog" args={['#100b20',9,30]}/>
   <ambientLight intensity={.8}/><directionalLight position={[0,3,5]} color="#d6dcff" intensity={1.2}/><directionalLight position={[-4,3,-3]} color="#00e5ff" intensity={4}/><directionalLight position={[5,4,-2]} color="#a855f7" intensity={4}/>
   <directionalLight position={[-4,6,4]} color="#e0e8ff" intensity={3}/>
   <spotLight position={[-3,4,-2]} color="#00e5ff" intensity={65} angle={.65} penumbra={1}/>
   <spotLight position={[5,5,-3]} color="#a855f7" intensity={85} angle={.65} penumbra={1}/>
   <pointLight position={[3,1,2]} color="#783cff" intensity={4}/>
   <Sparkles count={160} scale={[18,8,12]} size={2} speed={.25} opacity={.45} color="#8b9dff"/>
   <Temple/><group ref={group} position={[3.15,0,0]}>
     <Suspense fallback={<Html center><div style={{color:"#00e5ff",whiteSpace:"nowrap"}}>LOADING GUARDIAN...</div></Html>}>
       <Yazhi/>
     </Suspense>
   </group>
   <ContactShadows position={[3.15,.015,0]} opacity={.85} scale={10} blur={2.8} far={5} resolution={512}/>
   <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.025,0]}>
     <planeGeometry args={[100,100]}/>
     <meshStandardMaterial color="#14131e" roughness={1}/>
   </mesh>
 </>
}

export default function GuardianScene(){
 return <Canvas camera={{position:[0,2.2,9],fov:45}} dpr={[1,1.5]}>
   <World/>
 </Canvas>
}