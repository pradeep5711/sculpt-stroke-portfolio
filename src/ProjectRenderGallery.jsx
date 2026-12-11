import {useCallback,useEffect,useRef,useState} from 'react'
import {ChevronLeft,ChevronRight,Maximize2,RotateCcw,X,ZoomIn,ZoomOut} from 'lucide-react'
import {assetUrl} from './assetUrl.js'
import {imageAttrs} from './responsiveImage.js'
import './ProjectRenderGallery.css'

const DETAIL_SIZES='(max-width: 700px) 94vw, (max-width: 1200px) 88vw, 1100px'
const MIN_ZOOM=1
const MAX_ZOOM=3

export default function ProjectRenderGallery({project}){
 const renders=project.renders?.length
  ?project.renders
  :project.image
   ?[{src:`/artworks/${project.image}`,label:'Final Render',alt:project.title}]
   :[]

 const [activeIndex,setActiveIndex]=useState(0)
 const [loadedMap,setLoadedMap]=useState({})
 const [errorMap,setErrorMap]=useState({})
 const [lightboxOpen,setLightboxOpen]=useState(false)
 const [zoom,setZoom]=useState(1)
 const [pan,setPan]=useState({x:0,y:0})
 const [dragging,setDragging]=useState(false)

 const dialogRef=useRef(null)
 const triggerRef=useRef(null)
 const dragStartRef=useRef(null)
 const swipeStartRef=useRef(null)

 const total=renders.length
 const safeIndex=total>0?((activeIndex%total)+total)%total:0
 const current=renders[safeIndex]
 const hasMultiple=total>1

 const resetTransform=useCallback(()=>{
  setZoom(1)
  setPan({x:0,y:0})
  setDragging(false)
  dragStartRef.current=null
 },[])

 const selectIndex=useCallback((next)=>{
  if(total<=1)return
  setActiveIndex(((next%total)+total)%total)
  resetTransform()
 },[total,resetTransform])

 const step=useCallback((delta)=>{
  selectIndex(safeIndex+delta)
 },[safeIndex,selectIndex])

 const applyZoom=useCallback((nextZoom)=>{
  const clamped=Math.min(MAX_ZOOM,Math.max(MIN_ZOOM,Number(nextZoom.toFixed(2))))
  setZoom(clamped)
  if(clamped<=1){
   setPan({x:0,y:0})
   setDragging(false)
  }
 },[])

 const openLightbox=useCallback((event)=>{
  triggerRef.current=event?.currentTarget||null
  resetTransform()
  setLightboxOpen(true)
 },[resetTransform])

 const closeLightbox=useCallback(()=>{
  setLightboxOpen(false)
  resetTransform()
 },[resetTransform])

 useEffect(()=>{
  if(!lightboxOpen)return
  const dialog=dialogRef.current
  if(!dialog)return
  const previousOverflow=document.body.style.overflow
  document.body.style.overflow='hidden'
  if(!dialog.open)dialog.showModal()

  const onKeyDown=(event)=>{
   if(event.key==='ArrowLeft'){
    if(hasMultiple){
     event.preventDefault()
     step(-1)
    }
   }else if(event.key==='ArrowRight'){
    if(hasMultiple){
     event.preventDefault()
     step(1)
    }
   }else if(event.key==='+'||event.key==='='){
    event.preventDefault()
    applyZoom(zoom+0.5)
   }else if(event.key==='-'){
    event.preventDefault()
    applyZoom(zoom-0.5)
   }else if(event.key==='0'){
    event.preventDefault()
    resetTransform()
   }
  }

  window.addEventListener('keydown',onKeyDown)
  return()=>{
   window.removeEventListener('keydown',onKeyDown)
   if(dialog.open)dialog.close()
   document.body.style.overflow=previousOverflow
   triggerRef.current?.focus({preventScroll:true})
  }
 },[lightboxOpen,hasMultiple,step,zoom,applyZoom,resetTransform])

 const handleStageTouchStart=(event)=>{
  if(!hasMultiple)return
  const point=event.changedTouches?.[0]
  if(point)swipeStartRef.current={x:point.clientX,y:point.clientY}
 }

 const handleStageTouchEnd=(event)=>{
  if(!hasMultiple||!swipeStartRef.current)return
  const point=event.changedTouches?.[0]
  if(!point)return
  const dx=point.clientX-swipeStartRef.current.x
  const dy=point.clientY-swipeStartRef.current.y
  swipeStartRef.current=null
  if(Math.abs(dx)>44&&Math.abs(dx)>Math.abs(dy)){
   step(dx<0?1:-1)
  }
 }

 const handleLightboxPointerDown=(event)=>{
  if(zoom<=1){
   if(event.pointerType==='touch'&&hasMultiple){
    swipeStartRef.current={x:event.clientX,y:event.clientY}
   }
   return
  }
  event.currentTarget.setPointerCapture?.(event.pointerId)
  setDragging(true)
  dragStartRef.current={
   pointerId:event.pointerId,
   startX:event.clientX,
   startY:event.clientY,
   originX:pan.x,
   originY:pan.y,
  }
 }

 const handleLightboxPointerMove=(event)=>{
  if(!dragging||!dragStartRef.current)return
  const dx=event.clientX-dragStartRef.current.startX
  const dy=event.clientY-dragStartRef.current.startY
  const limit=260*(zoom-1)
  setPan({
   x:Math.max(-limit,Math.min(limit,dragStartRef.current.originX+dx)),
   y:Math.max(-limit,Math.min(limit,dragStartRef.current.originY+dy)),
  })
 }

 const handleLightboxPointerUp=(event)=>{
  if(dragging){
   event.currentTarget.releasePointerCapture?.(event.pointerId)
   setDragging(false)
   dragStartRef.current=null
   return
  }
  if(zoom<=1&&swipeStartRef.current&&hasMultiple){
   const dx=event.clientX-swipeStartRef.current.x
   const dy=event.clientY-swipeStartRef.current.y
   swipeStartRef.current=null
   if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)){
    step(dx<0?1:-1)
   }
  }
 }

 const handleLightboxWheel=(event)=>{
  event.preventDefault()
  applyZoom(zoom+(event.deltaY<0?0.25:-0.25))
 }

 const toggleZoomClick=()=>{
  if(zoom>1)resetTransform()
  else applyZoom(2)
 }

 if(!renders.length){
  return <div className="artwork">
   <div className="placeholder">
    <span>{project.type}</span>
    <small>ARTWORK PREVIEW PENDING</small>
   </div>
  </div>
 }

 const isLoaded=Boolean(loadedMap[current.src])
 const hasFailed=Boolean(errorMap[current.src])

 return <section className="render-gallery" aria-label={`${project.title} rendered artwork gallery`}>
  <div className="render-gallery-bar">
   <div className="render-gallery-meta">
    <span className="render-gallery-kicker">ORIGINAL RENDERS</span>
    <span className="render-gallery-count" aria-live="polite">
     {String(safeIndex+1).padStart(2,'0')} / {String(total).padStart(2,'0')}
    </span>
    {current.label&&<span className="render-gallery-label">{current.label}</span>}
   </div>
   <button
    type="button"
    className="render-fullscreen-btn"
    onClick={openLightbox}
    aria-label={`Open ${project.title} render in fullscreen`}
   >
    <Maximize2 size={15} strokeWidth={1.7} aria-hidden="true"/>
    <span>View Fullscreen</span>
   </button>
  </div>

  <div
   className="render-stage"
   onTouchStart={handleStageTouchStart}
   onTouchEnd={handleStageTouchEnd}
  >
   {(!isLoaded||hasFailed)&&<div className="placeholder">
    <span>{project.type}</span>
    <small>{hasFailed?'RENDER UNAVAILABLE':'LOADING RENDER'}</small>
   </div>}

   {!hasFailed&&<button
    type="button"
    className="render-stage-trigger"
    onClick={openLightbox}
    aria-label={`Enlarge and zoom ${current.alt||project.title}`}
   >
    <img
     key={current.src}
     src={assetUrl(current.src)}
     width={current.width}
     height={current.height}
     {...imageAttrs(current.src,DETAIL_SIZES)}
     alt={current.alt||`${project.title} — ${current.label||'Render'}`}
     style={{
      opacity:isLoaded?1:0,
      objectFit:project.coverFit||'contain',
     }}
     loading={safeIndex===0?'eager':'lazy'}
     fetchPriority={safeIndex===0?'high':'auto'}
     decoding="async"
     onLoad={()=>setLoadedMap(prev=>({...prev,[current.src]:true}))}
     onError={()=>setErrorMap(prev=>({...prev,[current.src]:true}))}
    />
   </button>}

   {hasMultiple&&<>
    <button
     type="button"
     className="render-stage-nav render-stage-prev"
     onClick={()=>step(-1)}
     aria-label="Previous render"
    >
     <ChevronLeft size={20} strokeWidth={1.8} aria-hidden="true"/>
    </button>
    <button
     type="button"
     className="render-stage-nav render-stage-next"
     onClick={()=>step(1)}
     aria-label="Next render"
    >
     <ChevronRight size={20} strokeWidth={1.8} aria-hidden="true"/>
    </button>
   </>}
  </div>

  {hasMultiple&&<div className="render-thumbs" role="tablist" aria-label="Select rendered view">
   {renders.map((item,index)=>{
    const active=index===safeIndex
    return <button
     key={item.src}
     type="button"
     role="tab"
     aria-selected={active}
     className={`render-thumb ${active?'is-active':''}`}
     onClick={()=>selectIndex(index)}
    >
     <img
      src={assetUrl(item.src)}
      {...imageAttrs(item.src,'160px')}
      alt={item.alt||`${project.title} view ${index+1}`}
      loading="lazy"
      decoding="async"
     />
     <span>{item.label||`Render ${index+1}`}</span>
    </button>
   })}
  </div>}

  <dialog
   ref={dialogRef}
   className="render-lightbox"
   aria-label={`${project.title} fullscreen render viewer`}
   onClose={closeLightbox}
   onClick={(event)=>{if(event.target===event.currentTarget)closeLightbox()}}
  >
   <div className="render-lightbox-shell">
    <header className="render-lightbox-header">
     <div className="render-lightbox-title">
      <span className="render-gallery-kicker">{project.title.toUpperCase()}</span>
      <span className="render-lightbox-sub">
       {String(safeIndex+1).padStart(2,'0')} / {String(total).padStart(2,'0')}
       {current.label?` — ${current.label}`:''}
      </span>
     </div>

     <div className="render-lightbox-controls" role="toolbar" aria-label="Zoom and viewer controls">
      <button
       type="button"
       className="render-tool-btn"
       onClick={()=>applyZoom(zoom-0.5)}
       disabled={zoom<=MIN_ZOOM}
       aria-label="Zoom out"
      >
       <ZoomOut size={16} aria-hidden="true"/>
      </button>
      <span className="render-zoom-readout" aria-live="polite">{Math.round(zoom*100)}%</span>
      <button
       type="button"
       className="render-tool-btn"
       onClick={()=>applyZoom(zoom+0.5)}
       disabled={zoom>=MAX_ZOOM}
       aria-label="Zoom in"
      >
       <ZoomIn size={16} aria-hidden="true"/>
      </button>
      <button
       type="button"
       className="render-tool-btn"
       onClick={resetTransform}
       disabled={zoom===1&&pan.x===0&&pan.y===0}
       aria-label="Reset zoom"
      >
       <RotateCcw size={15} aria-hidden="true"/>
      </button>
      <button
       type="button"
       className="render-lightbox-close"
       onClick={closeLightbox}
       aria-label="Close fullscreen render viewer"
      >
       <X size={16} aria-hidden="true"/>
       <span>CLOSE [ESC]</span>
      </button>
     </div>
    </header>

    <div
     className={`render-lightbox-viewport ${zoom>1?'is-zoomed':''} ${dragging?'is-dragging':''}`}
     onWheel={handleLightboxWheel}
     onPointerDown={handleLightboxPointerDown}
     onPointerMove={handleLightboxPointerMove}
     onPointerUp={handleLightboxPointerUp}
     onPointerCancel={handleLightboxPointerUp}
     onDoubleClick={toggleZoomClick}
    >
     <img
      src={assetUrl(current.src)}
      alt={current.alt||`${project.title} — ${current.label||'Render'}`}
      draggable={false}
      style={{
       transform:`translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
      }}
     />

     <button
      type="button"
      className="render-lightbox-nav render-lightbox-prev"
      onClick={(e)=>{e.stopPropagation();step(-1)}}
      disabled={!hasMultiple}
      aria-label="Previous render"
     >
      <ChevronLeft size={22} strokeWidth={1.8} aria-hidden="true"/>
     </button>
     <button
      type="button"
      className="render-lightbox-nav render-lightbox-next"
      onClick={(e)=>{e.stopPropagation();step(1)}}
      disabled={!hasMultiple}
      aria-label="Next render"
     >
      <ChevronRight size={22} strokeWidth={1.8} aria-hidden="true"/>
     </button>
    </div>

    <footer className="render-lightbox-footer">
     <span>
      {zoom>1
       ?'DRAG TO PAN · DOUBLE-CLICK OR RESET TO FIT'
       :hasMultiple
        ?'DOUBLE-CLICK OR USE + / - TO ZOOM · ARROWS TO NAVIGATE'
        :'DOUBLE-CLICK, SCROLL OR USE + / - TO ZOOM'}
     </span>
     {hasMultiple&&<div className="render-lightbox-pips">
      {renders.map((item,index)=><button
       key={item.src}
       type="button"
       className={index===safeIndex?'is-active':''}
       onClick={()=>selectIndex(index)}
       aria-label={`View ${item.label||`render ${index+1}`}`}
       aria-current={index===safeIndex?'true':undefined}
      />)}
     </div>}
    </footer>
   </div>
  </dialog>
 </section>
}
