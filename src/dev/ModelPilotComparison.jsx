import {useEffect,useState} from 'react'
import './ModelPilotComparison.css'

function formatMB(bytes){
 return Number.isFinite(bytes)&&bytes>0?`${(bytes/1e6).toFixed(2)} MB`:'...'
}

export default function ModelPilotComparison({modelUrl,pilotUrl,variant,status,onSelect}){
 const [sizes,setSizes]=useState({url:modelUrl,orig:null,pilot:null})

 useEffect(()=>{
  if(!modelUrl||!pilotUrl)return
  let cancelled=false
  async function headSize(url){
   try{
    const res=await fetch(url,{method:'HEAD'})
    if(!res.ok)return null
    const len=Number(res.headers.get('content-length'))
    return Number.isFinite(len)&&len>0?len:null
   }catch{
    return null
   }
  }
  Promise.all([headSize(modelUrl),headSize(pilotUrl)]).then(([orig,pilot])=>{
   if(!cancelled)setSizes({url:modelUrl,orig,pilot})
  })
  return()=>{cancelled=true}
 },[modelUrl,pilotUrl])

 const sameUrl=sizes.url===modelUrl
 const origSize=sameUrl?formatMB(sizes.orig):'...'
 const pilotSize=sameUrl?(sizes.pilot===null?'Pending':formatMB(sizes.pilot)):'...'
 const pilotMissing=sameUrl&&sizes.pilot===null&&status!=='downloading'

 return <aside className="model-compare" aria-label="Optimized GLB comparison">
  <div className="model-compare-head">
   <strong>Web GLB Comparison</strong>
   <span className="model-compare-badge">DEV ONLY</span>
  </div>
  <div className="model-compare-buttons">
   <button
    type="button"
    className="model-compare-btn"
    aria-pressed={variant==='original'}
    onClick={()=>onSelect('original')}
   >
    <strong>Original</strong>
    <span>{origSize}</span>
   </button>
   <button
    type="button"
    className="model-compare-btn"
    disabled={pilotMissing}
    aria-pressed={variant==='optimized'}
    onClick={()=>onSelect('optimized')}
   >
    <strong>Optimized</strong>
    <span>{pilotSize}</span>
   </button>
  </div>
  <p className="model-compare-note">
   Status: <strong>{variant==='optimized'?'Optimized':'Original'}</strong> ({status==='ready'?'loaded':status}). Switching frees previous GPU buffers cleanly.
  </p>
 </aside>
}
