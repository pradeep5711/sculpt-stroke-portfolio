import {useEffect,useState} from 'react'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {DRACOLoader} from 'three/examples/jsm/loaders/DRACOLoader.js'
import {OBJLoader} from 'three/examples/jsm/loaders/OBJLoader.js'
import {assetUrl} from './assetUrl.js'
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js'

let sharedGltfLoader=null
let decoderInitPromise=null

function getGltfLoader(){
 if(!decoderInitPromise){
  decoderInitPromise=MeshoptDecoder.ready.then(()=>{
   if(typeof Worker!=='undefined'&&typeof navigator!=='undefined'){
    try{MeshoptDecoder.useWorkers(Math.min(window.matchMedia('(pointer: coarse)').matches?1:4,navigator.hardwareConcurrency||2))}catch{/* Fallback to main-thread WASM */}
   }
  })
 }
 if(!sharedGltfLoader){
  const dracoLoader=new DRACOLoader()
  dracoLoader.setDecoderPath(assetUrl('/decoders/draco/'))
  dracoLoader.setWorkerLimit(window.matchMedia('(pointer: coarse)').matches?1:4)
  sharedGltfLoader=new GLTFLoader()
  sharedGltfLoader.setDRACOLoader(dracoLoader)
  sharedGltfLoader.setMeshoptDecoder(MeshoptDecoder)
 }
 return decoderInitPromise.then(()=>sharedGltfLoader)
}

export function formatBytes(bytes){
 if(!Number.isFinite(bytes)||bytes<=0)return '0 MB'
 if(bytes>=1024*1024*1024)return `${(bytes/(1024*1024*1024)).toFixed(2)} GB`
 if(bytes>=1024*1024)return `${(bytes/(1024*1024)).toFixed(1)} MB`
 return `${Math.max(1,Math.round(bytes/1024))} KB`
}

function disposeSceneResources(root){
 if(!root)return
 const materials=new Set()
 root.traverse(node=>{
  if(!node.isMesh)return
  node.geometry?.dispose?.()
  const list=Array.isArray(node.material)?node.material:[node.material]
  list.forEach(mat=>{if(mat)materials.add(mat)})
 })
 materials.forEach(mat=>{
  for(const value of Object.values(mat)){
   if(value&&typeof value==='object'&&typeof value.dispose==='function'&&value.isTexture)value.dispose()
  }
  mat.dispose?.()
 })
}

function combineChunks(chunks,totalBytes){
 const out=new Uint8Array(totalBytes)
 let offset=0
 for(const chunk of chunks){
  out.set(chunk,offset)
  offset+=chunk.byteLength
 }
 return out
}

/**
 * Fetch and parse a GLB/GLTF/OBJ asset on demand with byte-level download
 * progress, self-hosted Draco + Meshopt decoders, AbortController cleanup,
 * and structured error states for retry UI.
 */
export default function useProgressiveModel(modelUrl,retryToken=0,onDiagnostic){
 const activeKey=`${modelUrl||''}|${retryToken}`
 const [state,setState]=useState({
  key:activeKey,
  status:'downloading',
  percent:0,
  loadedBytes:0,
  totalBytes:0,
  error:null,
  asset:null,
 })

 useEffect(()=>{
  if(!modelUrl)return
  const controller=new AbortController()
  let cancelled=false

  let loadedScene=null

  const update=patch=>{
   if(!cancelled)setState(prev=>({...prev,key:activeKey,...patch}))
  }

  async function loadAsset(){
   await Promise.resolve()
   if(cancelled)return
   update({status:'downloading',percent:0,loadedBytes:0,totalBytes:0,error:null,asset:null})
   onDiagnostic?.('download','started',{url:modelUrl})
   try{
    const response=await fetch(modelUrl,{signal:controller.signal})
    if(!response.ok)throw new Error(`Unable to download 3D model (HTTP ${response.status}).`)

    const headerLength=Number(response.headers.get('content-length'))
    const totalBytes=Number.isFinite(headerLength)&&headerLength>0?headerLength:0
    let bytes

    if(response.body?.getReader){
     const reader=response.body.getReader()
     const chunks=[]
     let loadedBytes=0
     let lastEmit=0
     while(true){
      const {done,value}=await reader.read()
      if(done)break
      chunks.push(value)
      loadedBytes+=value.byteLength
      const now=performance.now()
      if(now-lastEmit>=75){
       lastEmit=now
       const percent=totalBytes?Math.min(96,Math.round((loadedBytes/totalBytes)*96)):null
       update({status:'downloading',percent,loadedBytes,totalBytes})
      }
     }
     bytes=combineChunks(chunks,loadedBytes)
     chunks.length=0
     update({status:'decoding',percent:98,loadedBytes,totalBytes:totalBytes||loadedBytes})
    }else{
     const buffer=await response.arrayBuffer()
     bytes=new Uint8Array(buffer)
     update({status:'decoding',percent:98,loadedBytes:bytes.byteLength,totalBytes:bytes.byteLength})
    }

    if(cancelled)return
    // Yield a paint frame so "Decoding 3D geometry..." is visible before parsing.
    await new Promise(resolve=>requestAnimationFrame(resolve))
    if(cancelled)return

    if(/\.obj(?:[?#]|$)/i.test(modelUrl)){
     const text=new TextDecoder().decode(bytes)
     bytes=null
     const scene=new OBJLoader().parse(text)
     if(cancelled){disposeSceneResources(scene);return}
     loadedScene=scene
     update({status:'ready',percent:100,error:null,asset:{type:'obj',scene,parser:null}})
     return
    }

    onDiagnostic?.('decode','started',{format:'glb'})
    const baseLoader=await getGltfLoader()
    let compressedBuffers=0,decodedBuffers=0
    const tracedDecoder=onDiagnostic?{...MeshoptDecoder,decodeGltfBufferAsync:async(...args)=>{
     compressedBuffers++
     if(compressedBuffers===1)onDiagnostic('meshopt','decoding',{wasmReady:true})
     try{const result=await MeshoptDecoder.decodeGltfBufferAsync(...args);decodedBuffers++;return result}
     catch(error){onDiagnostic('meshopt','failed',{message:error.message});throw error}
    }}:null
    const loader=onDiagnostic?new GLTFLoader().setDRACOLoader(baseLoader.dracoLoader).setMeshoptDecoder(tracedDecoder):baseLoader
    if(cancelled)return
    const cleanUrl=modelUrl.split(/[?#]/)[0]
    const resourcePath=cleanUrl.slice(0,cleanUrl.lastIndexOf('/')+1)
    const buffer=bytes.buffer
    bytes=null

    const gltf=await new Promise((resolve,reject)=>{
     loader.parse(buffer,resourcePath,resolve,err=>reject(err instanceof Error?err:new Error(String(err||'Failed to decode 3D model.'))))
    })
    if(cancelled){disposeSceneResources(gltf.scene);return}
    loadedScene=gltf.scene
    update({status:'ready',percent:100,error:null,asset:{type:'glb',scene:gltf.scene,parser:gltf.parser}})
   }catch(err){
    if(cancelled||controller.signal.aborted)return
    const message=err?.message||'Unable to load 3D model. Check your connection and try again.'
    onDiagnostic?.('loader-error','failed',{message})
    update({status:'error',error:message,asset:null})
   }
  }

  loadAsset()
  return()=>{
   cancelled=true
   controller.abort()
   disposeSceneResources(loadedScene)
   loadedScene=null
  }
 },[modelUrl,retryToken,activeKey,onDiagnostic])

 if(state.key!==activeKey){
  return {status:'downloading',percent:0,loadedBytes:0,totalBytes:0,error:null,asset:null}
 }
 return state
}
