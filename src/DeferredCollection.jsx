import {Suspense,useEffect,useRef,useState} from 'react'
import {mobileRendering} from './useMobileRendering.js'
const visited=new Set()
export default function DeferredCollection({id,title,children}){
 const host=useRef(null)
 const [ready,setReady]=useState(()=>visited.has(id)||!mobileRendering()||location.hash===`#${id}`)
 useEffect(()=>{
  if(ready){visited.add(id);return}
  const show=()=>{if(location.hash===`#${id}`)setReady(true)}
  const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))setReady(true)})
  observer.observe(host.current)
  window.addEventListener('hashchange',show)
  return()=>{observer.disconnect();window.removeEventListener('hashchange',show)}
 },[ready,id])
 return <div ref={host} id={ready?undefined:id}>
  {ready?<Suspense fallback={<div className="collection-loading" role="status">Loading {title}…</div>}>{children}</Suspense>:<div className="collection-loading"><h2>{title}</h2><button onClick={()=>setReady(true)}>Explore collection</button></div>}
 </div>
}
