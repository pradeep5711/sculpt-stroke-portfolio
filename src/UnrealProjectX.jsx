import {useEffect,useRef,useState} from 'react'
import {Maximize2,Play,Volume2} from 'lucide-react'
import renders,{projectXVideo} from './projectXRenders.js'
import './UnrealProjectX.css'
import {imageAttrs} from './responsiveImage.js'
import {assetUrl} from './assetUrl.js'

export default function UnrealProjectX({solo=false}){
 const root=useRef(null),dialog=useRef(null),theaterDialog=useRef(null)
 const trigger=useRef(null),theaterTrigger=useRef(null)
 const inlineVideo=useRef(null),theaterVideo=useRef(null),handoff=useRef({time:0,volume:1,muted:false})
 const touch=useRef(null),swiped=useRef(false)
 const [active,setActive]=useState(0),[flipped,setFlipped]=useState(false)
 const [galleryOpen,setGalleryOpen]=useState(false),[index,setIndex]=useState(0)
 const [started,setStarted]=useState(false),[theaterOpen,setTheaterOpen]=useState(false)

 const total=renders.length
 const totalLabel=String(total).padStart(2,'0')
 const go=delta=>setIndex(current=>(current+delta+total)%total)
 const select=next=>{
  setActive((next+total)%total);setFlipped(false)
  root.current?.querySelectorAll('.unreal-card-tilt').forEach(card=>{card.style.setProperty('--tilt-x','0deg');card.style.setProperty('--tilt-y','0deg')})
 }
 const open=(event,renderIndex=active)=>{trigger.current=event.currentTarget;setIndex(renderIndex);setGalleryOpen(true)}

 const startInline=()=>{
  const video=inlineVideo.current
  setStarted(true)
  if(!video)return
  video.muted=false
  video.play().catch(()=>{})
 }

 const openTheater=event=>{
  theaterTrigger.current=event.currentTarget
  const inline=inlineVideo.current
  if(inline){
   handoff.current={time:inline.currentTime||0,volume:inline.volume??1,muted:Boolean(inline.muted)}
   inline.pause()
  }
  setTheaterOpen(true)
 }

 useEffect(()=>{
  const section=root.current
  if(!section||!('IntersectionObserver' in window)||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const observer=new IntersectionObserver(entries=>{
   if(entries.some(entry=>entry.isIntersecting)){section.classList.add('is-visible');observer.disconnect()}
  },{threshold:0.1})
  section.classList.add('has-reveal');observer.observe(section)
  return()=>{observer.disconnect();section.classList.remove('has-reveal')}
 },[])

 useEffect(()=>{
  if(!galleryOpen)return
  const modal=dialog.current,overflow=document.body.style.overflow
  document.body.style.overflow='hidden';modal.showModal()
  return()=>{if(modal.open)modal.close();document.body.style.overflow=overflow;trigger.current?.focus({preventScroll:true})}
 },[galleryOpen])

 useEffect(()=>{
  if(!theaterOpen)return
  const modal=theaterDialog.current,overflow=document.body.style.overflow
  document.body.style.overflow='hidden';modal.showModal()
  const video=theaterVideo.current
  if(video){
   const {time,volume,muted}=handoff.current
   const sync=()=>{
    if(time>0&&Number.isFinite(video.duration))video.currentTime=Math.min(time,Math.max(0,video.duration-0.1))
    video.volume=volume;video.muted=muted
    video.play().catch(()=>{})
   }
   if(video.readyState>=1)sync()
   else video.addEventListener('loadedmetadata',sync,{once:true})
  }
  return()=>{
   if(video)video.pause()
   if(modal.open)modal.close()
   document.body.style.overflow=overflow
   theaterTrigger.current?.focus({preventScroll:true})
  }
 },[theaterOpen])

 const tilt=event=>{
  if(event.pointerType==='touch'||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const card=event.currentTarget,rect=card.getBoundingClientRect()
  card.style.setProperty('--tilt-x',`${-(event.clientY-rect.top-rect.height/2)/rect.height*10}deg`)
  card.style.setProperty('--tilt-y',`${(event.clientX-rect.left-rect.width/2)/rect.width*12}deg`)
 }

 const videoSrc=assetUrl(projectXVideo.src)
 const posterSrc=assetUrl(projectXVideo.poster)

 return <section ref={root} className={`works-2d-section unreal-project-x ${solo?'is-solo':''}`} aria-labelledby="unreal-heading" style={{'--works-accent':'#c7b38a','--works-secondary':'#424b59'}}>
  <div className="works-2d-head"><div><small className="works-kicker">UNREAL ENGINE // REAL-TIME CINEMATIC</small><h3 className="works-2d-title" id="unreal-heading">Unreal Engine<span>.</span></h3><p className="works-2d-sub">Project X · Real-Time Cinematic Sequence &amp; Render Gallery</p></div></div>

  <figure className="unreal-cinema-showcase">
   <div className="unreal-cinema-bar">
    <div className="unreal-cinema-meta">
     <span className="unreal-cinema-kicker">FEATURED SEQUENCE // {projectXVideo.title.toUpperCase()}</span>
     <span className="unreal-cinema-specs">{projectXVideo.duration} · {projectXVideo.resolution} · {projectXVideo.fps}</span>
    </div>
    <button type="button" className="unreal-theater-btn" onClick={openTheater} aria-label="Watch Project X cinematic in fullscreen theater">
     <Maximize2 size={14} strokeWidth={1.7} aria-hidden="true"/>
     <span>Theater View</span>
    </button>
   </div>

   <div className={`unreal-cinema-stage ${started?'is-playing':''}`}>
    <video
     ref={inlineVideo}
     src={videoSrc}
     poster={posterSrc}
     controls={started}
     playsInline
     preload="metadata"
     onPlay={()=>setStarted(true)}
     aria-label={`${projectXVideo.title} — ${projectXVideo.subtitle} Unreal Engine cinematic`}
    />
    {!started&&<button type="button" className="unreal-play-overlay" onClick={startInline} aria-label={`Play ${projectXVideo.title} cinematic with original audio`}>
     <span className="unreal-play-disc" aria-hidden="true"><Play size={26} fill="currentColor" strokeWidth={1.5}/></span>
     <span className="unreal-play-label">Play Cinematic</span>
     <span className="unreal-play-sub"><Volume2 size={13} strokeWidth={1.8} aria-hidden="true"/> {projectXVideo.duration} · {projectXVideo.audio}</span>
    </button>}
   </div>

   <figcaption className="unreal-cinema-footer">
    <div className="unreal-cinema-copy">
     <h4>{projectXVideo.title} — {projectXVideo.subtitle}</h4>
     <p>{projectXVideo.description}</p>
    </div>
    <div className="unreal-cinema-tags" aria-label="Cinematic technical details">
     <span>Unreal Engine</span>
     <span>{projectXVideo.resolution}</span>
     <span>{projectXVideo.audio}</span>
    </div>
   </figcaption>
  </figure>

  <div className="unreal-stills-head">
   <small className="works-kicker">STILL FRAMES // {totalLabel} RENDERED VIEWS</small>
  </div>

  <div className="works-carousel-shell" tabIndex={0} role="region" aria-roledescription="carousel" aria-label="Project X render carousel"
   onKeyDown={event=>{
    if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();select(active+(event.key==='ArrowRight'?1:-1))}
    else if(event.target===event.currentTarget&&(event.key==='Enter'||event.key===' ')){event.preventDefault();setFlipped(value=>!value)}
   }}
   onTouchStart={event=>{const point=event.changedTouches[0];touch.current={x:point.clientX,y:point.clientY};swiped.current=false}}
   onTouchEnd={event=>{if(!touch.current)return;const point=event.changedTouches[0],dx=point.clientX-touch.current.x,dy=point.clientY-touch.current.y;touch.current=null;if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)){swiped.current=true;select(active+(dx<0?1:-1))}}}
   onTouchCancel={()=>{touch.current=null;swiped.current=false}}
   onClickCapture={event=>{if(swiped.current){event.preventDefault();event.stopPropagation();swiped.current=false}}}
  >
   <div className="works-stage">{renders.map((render,renderIndex)=>{
    // Same circular offsets and perspective slots as Blender Creations.
    let offset=(renderIndex-active+total)%total
    if(offset>total/2)offset-=total
    const center=offset===0,visible=Math.abs(offset)<=1
    const slot=center?'center':offset===-1?'prev':offset===1?'next':'hidden'
    return <div key={render.name} className={`works-card-slot works-slot-${slot}`} aria-hidden={!visible} role="group" aria-roledescription="slide" aria-label={`Project X ${render.name}, ${renderIndex+1} of ${total}`} onClick={()=>{if(visible&&!center)select(renderIndex)}} style={{'--card-accent':'#c7b38a','--card-secondary':'#424b59'}}>
     {/* Float and tilt wrappers cannot overwrite the shared Blender flip transform. */}
     <div className="unreal-card-float">
      <div className="unreal-card-tilt" onPointerMove={center?tilt:undefined} onPointerLeave={event=>{event.currentTarget.style.setProperty('--tilt-x','0deg');event.currentTarget.style.setProperty('--tilt-y','0deg')}}>
       <div className={`works-card unreal-card-flipper ${center&&flipped?'is-flipped':''}`}>
        <div className="works-card-face works-card-front" inert={!center||flipped}>
         <div className="works-card-glow" aria-hidden="true"/>
         <div className="works-card-top"><span className="works-card-index">{String(renderIndex+1).padStart(2,'0')} / {totalLabel}</span><span className="works-card-cat">Unreal Engine</span></div>
         <div className="works-card-media works-2d-media"><img src={assetUrl(render.preview)} {...imageAttrs(render.preview)} alt={`Project X — ${render.name}`} loading={visible?'eager':'lazy'} decoding="async"/></div>
         <div className="works-card-footer"><div><h3>Project X</h3><span className="unreal-render-name">{render.name}</span></div>{center&&<div className="works-front-actions">
          <button type="button" className="works-flip-btn" aria-label={`Flip ${render.name} to render details`} onClick={()=>setFlipped(true)}>Details</button>
          <button type="button" className="works-direct-link unreal-preview-action" aria-label={`View full artwork ${render.name}`} onClick={event=>open(event,renderIndex)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M14 4h6v6M20 4 9 15M10 4H4v16h16v-6"/></svg></button>
         </div>}</div>
        </div>
        <div className="works-card-face works-card-back" inert={!center||!flipped}>
         <div className="works-back-header"><small>Unreal Engine</small><button type="button" className="works-flip-back" aria-label={`Flip ${render.name} back to artwork`} onClick={()=>setFlipped(false)}>&larr; Cover</button></div>
         <h3>Project X</h3><dl className="unreal-project-details"><div><dt>Render</dt><dd>{render.name}</dd></div><div><dt>Category</dt><dd>Real-Time Rendering</dd></div><div><dt>Presentation</dt><dd>Cinematic Render Gallery</dd></div></dl>
         <div className="works-back-actions works-2d-actions"><button type="button" className="works-btn-3d works-2d-full-btn" onClick={event=>open(event,renderIndex)}>View Full Artwork</button></div>
        </div>
       </div>
      </div>
     </div>
    </div>
   })}</div>
   <div className="works-controls">
    <button type="button" className="works-nav-btn" onClick={()=>select(active-1)} aria-label="Previous Project X card"><span>← Previous</span></button>
    <div className="works-indicator"><span className="works-counter" aria-live="polite">{String(active+1).padStart(2,'0')} / {totalLabel}</span><div className="works-pips">{renders.map((render,renderIndex)=><button type="button" key={render.name} className={`works-pip ${renderIndex===active?'active':''}`} aria-label={`Select ${render.name}`} aria-current={renderIndex===active?'true':undefined} onClick={()=>select(renderIndex)}/>)}</div></div>
    <button type="button" className="works-nav-btn" onClick={()=>select(active+1)} aria-label="Next Project X card"><span>Next →</span></button>
   </div>
  </div>

  <dialog ref={theaterDialog} className="drawing-lightbox unreal-theater-modal" aria-label="Project X fullscreen cinematic theater" onClose={()=>setTheaterOpen(false)} onClick={event=>{if(event.target===event.currentTarget)setTheaterOpen(false)}}>
   <div className="drawing-lightbox-content unreal-theater-content">
    <button type="button" className="drawing-lightbox-close" onClick={()=>setTheaterOpen(false)} aria-label="Close Project X theater">CLOSE [ESC]</button>
    {theaterOpen&&<>
     <video ref={theaterVideo} className="unreal-theater-video" src={videoSrc} poster={posterSrc} controls playsInline aria-label={`${projectXVideo.title} fullscreen cinematic video`}/>
     <p className="unreal-theater-caption">{projectXVideo.title} — {projectXVideo.subtitle} · {projectXVideo.resolution} · {projectXVideo.audio}</p>
    </>}
   </div>
  </dialog>

  <dialog ref={dialog} className="drawing-lightbox unreal-render-lightbox" aria-label="Project X fullscreen render gallery" onClose={()=>setGalleryOpen(false)} onClick={event=>{if(event.target===event.currentTarget)setGalleryOpen(false)}}
   onKeyDown={event=>{if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();event.stopPropagation();go(event.key==='ArrowRight'?1:-1)}}}
   onTouchStart={event=>{const point=event.changedTouches[0];touch.current={x:point.clientX,y:point.clientY}}}
   onTouchEnd={event=>{if(!touch.current)return;const point=event.changedTouches[0],dx=point.clientX-touch.current.x,dy=point.clientY-touch.current.y;touch.current=null;if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy))go(dx<0?1:-1)}}>
   <div className="drawing-lightbox-content">
    <button type="button" className="drawing-lightbox-close" onClick={()=>setGalleryOpen(false)} aria-label="Close Project X gallery">CLOSE [ESC]</button>
    {galleryOpen&&<><img key={renders[index].original} src={assetUrl(renders[index].original)} alt={`Project X — ${renders[index].name}`}/><div className="unreal-gallery-controls"><button type="button" className="works-nav-btn" onClick={()=>go(-1)} aria-label="Previous Project X render">← Previous</button><p aria-live="polite">{renders[index].name} · {index+1} / {renders.length}</p><button type="button" className="works-nav-btn" onClick={()=>go(1)} aria-label="Next Project X render">Next →</button></div></>}
   </div>
  </dialog>
 </section>
}
