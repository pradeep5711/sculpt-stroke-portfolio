import {useCallback,useLayoutEffect,useRef,useState} from 'react'

const currentRoute=()=>{const hash=window.location.hash;return !hash||hash==='#'?'#home':hash}
const scrollBehavior=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'
const projectRoute=route=>route.startsWith('#project/')
const position=()=>({x:window.scrollX,y:window.scrollY})
let fallbackKey=0
const key=()=>globalThis.crypto?.randomUUID?.()||`portfolio-${Date.now()}-${++fallbackKey}`
const valid=record=>record?.version===1&&record.route===currentRoute()
const write=record=>history.replaceState({...history.state,portfolio:record},'',record.route)
function scrollTo(saved){
 window.scrollTo({left:saved.x,top:saved.y,behavior:'instant'})
}

// History entries own their route, category, page position and viewer state.
// A viewer is an extra history entry at the same URL, so Back closes it first.
export default function usePortfolioNavigation(){
 const [entry,setEntry]=useState(()=>{
  const stored=history.state?.portfolio
  if(valid(stored))return stored
  const initial={version:1,key:key(),index:0,route:currentRoute(),filter:'All',viewer:false,scroll:null,works:null}
  write(initial);return initial
 })
 const current=useRef(entry),scrollFrame=useRef(0),viewerTrigger=useRef(null),lastRoute=useRef(entry.route)
 current.current=entry
 const snapshot=useCallback(()=>{
  cancelAnimationFrame(scrollFrame.current);scrollFrame.current=0
  const active=current.current
  if(active.viewer)return active
  const next={...active,scroll:position()}
  current.current=next;write(next)
  return next
 },[])
 useLayoutEffect(()=>{
  const previousRestoration=history.scrollRestoration
  const previousGutter=document.documentElement.style.scrollbarGutter
  history.scrollRestoration='manual'
  document.documentElement.style.scrollbarGutter='stable'
  const update=()=>{
   cancelAnimationFrame(scrollFrame.current);scrollFrame.current=0
   let next=history.state?.portfolio
   if(!valid(next)){
    next={version:1,key:key(),index:current.current.index+1,route:currentRoute(),filter:current.current.filter,viewer:false,scroll:null,works:null}
    write(next)
   }
   if(next.key!==current.current.key||next.viewer!==current.current.viewer){current.current=next;setEntry(next)}
  }
  const save=()=>{
   if(current.current.viewer||scrollFrame.current)return
   const activeKey=current.current.key
   scrollFrame.current=requestAnimationFrame(()=>{
    scrollFrame.current=0
    if(current.current.key===activeKey&&!current.current.viewer)snapshot()
   })
  }
  window.addEventListener('popstate',update)
  window.addEventListener('hashchange',update)
  window.addEventListener('scroll',save,{passive:true})
  window.addEventListener('pagehide',snapshot)
  return()=>{
   cancelAnimationFrame(scrollFrame.current)
   window.removeEventListener('popstate',update);window.removeEventListener('hashchange',update)
   window.removeEventListener('scroll',save);window.removeEventListener('pagehide',snapshot)
   history.scrollRestoration=previousRestoration
   document.documentElement.style.scrollbarGutter=previousGutter
  }
 },[snapshot])
 // Freeze the underlying project, preserving exact coordinates and scrollbar width.
 // Cleanup runs before the next route's layout restoration, without smooth scrolling.
 useLayoutEffect(()=>{
  if(!entry.viewer)return
  const body=document.body,saved=entry.scroll||position()
  const styles={position:body.style.position,top:body.style.top,left:body.style.left,width:body.style.width,overflow:body.style.overflow}
  Object.assign(body.style,{position:'fixed',top:`-${saved.y}px`,left:`-${saved.x}px`,width:'100%',overflow:'hidden'})
  document.querySelector('.viewer-close')?.focus({preventScroll:true})
  const escape=event=>{if(event.key==='Escape'&&!event.repeat){event.preventDefault();history.back()}}
  window.addEventListener('keydown',escape)
  return()=>{
   window.removeEventListener('keydown',escape);Object.assign(body.style,styles)
   scrollTo(saved);viewerTrigger.current?.focus({preventScroll:true})
  }
 },[entry.viewer,entry.key])
 useLayoutEffect(()=>{
  // Coming back from a project page swaps the whole page in, so jump straight to the section.
  const fromProject=projectRoute(lastRoute.current)&&!projectRoute(entry.route)
  lastRoute.current=entry.route
  if(entry.viewer)return
  if(entry.scroll){
   scrollTo(entry.scroll)
   if(entry.focusId)document.querySelector(`[data-project-id="${CSS.escape(entry.focusId)}"]`)?.focus({preventScroll:true})
   return
  }
  if(projectRoute(entry.route)){scrollTo({x:0,y:0});return}
  const targetId=entry.route.slice(1)
  const behavior=fromProject?'instant':scrollBehavior()
  const scrollTarget=()=>{
   const target=document.getElementById(targetId)
   if(!target)return false
   target.scrollIntoView({behavior})
   return true
  }
  const found=scrollTarget()
  if(found&&!document.querySelector('.collection-loading')){
   // Images above can still grow during a smooth scroll; settle on the section once it ends.
   const settle=()=>{
    const target=document.getElementById(targetId)
    if(!target)return
    const offset=target.getBoundingClientRect().top-(parseFloat(getComputedStyle(target).scrollMarginTop)||0)
    if(Math.abs(offset)>8)target.scrollIntoView({behavior:'instant'})
   }
   const cancel=()=>{window.removeEventListener('scrollend',settle);window.removeEventListener('wheel',cancel);window.removeEventListener('touchstart',cancel);window.removeEventListener('keydown',cancel)}
   if(behavior==='smooth'&&'onscrollend' in window){
    window.addEventListener('scrollend',settle,{once:true})
    window.addEventListener('wheel',cancel,{passive:true,once:true})
    window.addEventListener('touchstart',cancel,{passive:true,once:true})
    window.addEventListener('keydown',cancel,{once:true})
   }
   return cancel
  }
  let observer=null,timer=0
  const stop=()=>{observer?.disconnect();observer=null;clearTimeout(timer);window.removeEventListener('wheel',stop);window.removeEventListener('touchstart',stop);window.removeEventListener('keydown',stop)}
  observer=new MutationObserver(()=>{
   if(scrollTarget()&&!document.querySelector('.collection-loading'))stop()
  })
  observer.observe(document.body,{childList:true,subtree:true})
  window.addEventListener('wheel',stop,{passive:true,once:true})
  window.addEventListener('touchstart',stop,{passive:true,once:true})
  window.addEventListener('keydown',stop,{once:true})
  timer=setTimeout(stop,3000)
  return stop
 },[entry.key,entry.viewer,entry.route])

 const navigate=useCallback((route,focusId)=>{
  let active=snapshot()
  if(route==='#works'&&projectRoute(active.route)&&active.works&&active.index>active.works.index){
   history.go(active.works.index-active.index);return
  }
  if(route===active.route){
   if(!projectRoute(route))document.getElementById(route.slice(1))?.scrollIntoView({behavior:scrollBehavior()})
   return
  }
  if(focusId){active={...active,focusId};current.current=active;write(active)}
  const works=projectRoute(route)?(projectRoute(active.route)?active.works:{index:active.index,key:active.key}):null
  const next={version:1,key:key(),index:active.index+1,route,filter:active.filter,viewer:false,scroll:null,works}
  history.pushState({...history.state,portfolio:next},'',route);current.current=next;setEntry(next)
 },[snapshot])
 const handleNavigation=useCallback(event=>{
  if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return
  const anchor=event.target.closest('a[href^="#"]')
  if(!anchor||anchor.target==='_blank'||anchor.hasAttribute('download'))return
  const route=anchor.getAttribute('href')
  if(!/^#(?:home|works|about|contact|project\/[^/]+)$/.test(route))return
  event.preventDefault();navigate(route,anchor.dataset.projectId)
 },[navigate])
 const setFilter=useCallback(filter=>{
  const next={...snapshot(),filter};current.current=next;write(next);setEntry(next)
 },[snapshot])
 const openViewer=useCallback(()=>{
  const active=snapshot()
  if(active.viewer||!projectRoute(active.route))return
  const next={...active,key:key(),index:active.index+1,viewer:true}
  history.pushState({...history.state,portfolio:next},'',active.route);current.current=next;setEntry(next)
 },[snapshot])
 const closeViewer=useCallback(()=>{if(current.current.viewer)history.back()},[])
 const openProjectViewer=useCallback((projectId,focusId)=>{
  if(!projectId)return
  let active=snapshot()
  const route='#project/'+projectId
  if(active.route===route){openViewer();return}
  if(focusId){active={...active,focusId};current.current=active;write(active)}
  const works=projectRoute(active.route)?active.works:{index:active.index,key:active.key}
  const projectEntry={version:1,key:key(),index:active.index+1,route,filter:active.filter,viewer:false,scroll:null,works}
  const viewerEntry={...projectEntry,key:key(),index:projectEntry.index+1,viewer:true}
  history.pushState({...history.state,portfolio:projectEntry},'',route)
  history.pushState({...history.state,portfolio:viewerEntry},'',route)
  current.current=viewerEntry
  setEntry(viewerEntry)
 },[snapshot,openViewer])
 return {route:entry.route,filter:entry.filter,viewer:entry.viewer,setFilter,openViewer,openProjectViewer,closeViewer,handleNavigation,viewerTrigger}
}
