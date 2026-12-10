import {Component} from 'react'
import {formatBytes} from './useProgressiveModel.js'
import './ModelLoaderOverlay.css'

export class ViewerErrorBoundary extends Component{
 constructor(props){
  super(props)
  this.state={hasError:false}
 }
 static getDerivedStateFromError(){
  return {hasError:true}
 }
 componentDidCatch(error){
  this.props.onError?.(error?.message||'3D viewer encountered a rendering error.')
 }
 render(){
  if(this.state.hasError)return null
  return this.props.children
 }
}

export default function ViewerStatusOverlay({status,percent,loadedBytes,totalBytes,error,onRetry,coverUrl,artworkTitle}){
 if(!error&&status==='ready')return null
 const isError=Boolean(error)||status==='error'
 const title=isError
  ?'UNABLE TO LOAD 3D MODEL'
  :status==='decoding'
   ?'DECODING 3D GEOMETRY'
   :'DOWNLOADING 3D MODEL'
 const detail=isError
  ?(error||'Unable to load 3D model. Check your connection and try again.')
  :status==='decoding'
   ?`${totalBytes?formatBytes(totalBytes)+' received — ':''}Preparing meshes, materials and lighting...`
   :totalBytes
    ?`${formatBytes(loadedBytes)} / ${formatBytes(totalBytes)}`
    :loadedBytes>0
     ?`${formatBytes(loadedBytes)} downloaded`
     :'Connecting to model asset...'

 return <div className={`viewer-status-overlay${isError&&coverUrl?' has-artwork':''}`} role={isError?'alert':'status'} aria-live="polite">
  {isError&&coverUrl&&<img className="viewer-fallback-art" src={coverUrl} alt={artworkTitle||'Original artwork'}/> }
  <div className={`viewer-status-card${isError?' is-error':''}`}>
   <div className="viewer-status-eyebrow">{title}</div>
   {!isError&&<div className="viewer-status-percent">{percent!==null?`${percent}%`:'...'}</div>}
   {!isError&&<div className="viewer-status-bar" aria-hidden="true">
    <div className={`viewer-status-fill${percent===null?' is-indeterminate':''}`} style={percent!==null?{width:`${percent}%`}:undefined}/>
   </div>}
   <p className="viewer-status-detail">{detail}</p>
   {isError&&<button type="button" className="viewer-retry-btn" onClick={onRetry}>RETRY LOADING</button>}
  </div>
 </div>
}
