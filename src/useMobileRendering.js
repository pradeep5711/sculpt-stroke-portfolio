import {useEffect,useState} from 'react'
export function mobileRendering(){
 return typeof window!=='undefined'&&(window.matchMedia('(max-width: 768px), (pointer: coarse)').matches||Boolean(navigator.connection?.saveData))
}
export default function useMobileRendering(){
 const [mobile,setMobile]=useState(mobileRendering)
 useEffect(()=>{
  const query=window.matchMedia('(max-width: 768px), (pointer: coarse)')
  const update=()=>setMobile(mobileRendering())
  query.addEventListener('change',update)
  navigator.connection?.addEventListener?.('change',update)
  return()=>{query.removeEventListener('change',update);navigator.connection?.removeEventListener?.('change',update)}
 },[])
 return mobile
}
