import {useEffect,useRef,useState} from 'react'
import photoshopArtworks from './photoshopArtworks.js'
import './PhotoshopCreations.css'
import {imageAttrs} from './responsiveImage.js'
import {assetUrl} from './assetUrl.js'

// Collection content is configurable; Photoshop remains the unchanged default.
export default function PhotoshopCreations({solo=false,items=photoshopArtworks,heading='Photoshop Creations & Mockups',subtitle='Graphic Design, Photo Manipulation & Real-World Presentation',sectionId='photoshop',software='Adobe Photoshop',kicker='ADOBE PHOTOSHOP // DESIGN COLLECTION'}){
 const projects=items
 const root=useRef(null),dialog=useRef(null),trigger=useRef(null),touch=useRef(null),swiped=useRef(false)
 const [active,setActive]=useState(0),[flipped,setFlipped]=useState(false),[galleryOpen,setGalleryOpen]=useState(false),[index,setIndex]=useState(0)
 const gallery=projects
 const go=delta=>setIndex(current=>(current+delta+gallery.length)%gallery.length)
 const select=next=>{
  setActive((next+projects.length)%projects.length);setFlipped(false)
  root.current?.querySelectorAll('.photoshop-card-tilt').forEach(card=>{card.style.setProperty('--tilt-x','0deg');card.style.setProperty('--tilt-y','0deg')})
 }
 const open=(event,projectIndex=active)=>{trigger.current=event.currentTarget;setIndex(projectIndex);setGalleryOpen(true)}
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
 const tilt=event=>{
  if(event.pointerType==='touch'||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const card=event.currentTarget,rect=card.getBoundingClientRect()
  card.style.setProperty('--tilt-x',`${-(event.clientY-rect.top-rect.height/2)/rect.height*10}deg`)
  card.style.setProperty('--tilt-y',`${(event.clientX-rect.left-rect.width/2)/rect.width*12}deg`)
 }
 return <section ref={root} className={`works-2d-section photoshop-creations ${solo?'is-solo':''}`} aria-labelledby={`${sectionId}-heading`} style={{'--works-accent':'#c7b38a','--works-secondary':'#424b59'}}>
  <div className="works-2d-head"><div><small className="works-kicker">{kicker}</small><h3 className="works-2d-title" id={`${sectionId}-heading`}>{heading}<span>.</span></h3><p className="works-2d-sub">{subtitle}</p></div></div>
  <div className="works-carousel-shell" tabIndex={0} role="region" aria-roledescription="carousel" aria-label={`${heading} artwork carousel`}
   onKeyDown={event=>{
    if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();select(active+(event.key==='ArrowRight'?1:-1))}
    else if(event.target===event.currentTarget&&(event.key==='Enter'||event.key===' ')){event.preventDefault();setFlipped(value=>!value)}
   }}
   onTouchStart={event=>{const point=event.changedTouches[0];touch.current={x:point.clientX,y:point.clientY};swiped.current=false}}
   onTouchEnd={event=>{if(!touch.current)return;const point=event.changedTouches[0],dx=point.clientX-touch.current.x,dy=point.clientY-touch.current.y;touch.current=null;if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)){swiped.current=true;select(active+(dx<0?1:-1))}}}
   onTouchCancel={()=>{touch.current=null;swiped.current=false}}
   onClickCapture={event=>{if(swiped.current){event.preventDefault();event.stopPropagation();swiped.current=false}}}
  >
   <div className="works-stage">{projects.map((project,projectIndex)=>{
    // Same circular offsets and perspective slots as Blender Creations.
    let offset=(projectIndex-active+projects.length)%projects.length
    if(offset>projects.length/2)offset-=projects.length
    const center=offset===0,visible=Math.abs(offset)<=1,slot=center?'center':offset===-1?'prev':offset===1?'next':'hidden'
    return <div key={project.id} className={`works-card-slot works-slot-${slot}`} aria-hidden={!visible} role="group" aria-roledescription="slide" aria-label={`${project.name}, ${projectIndex+1} of ${projects.length}`} onClick={()=>{if(visible&&!center)select(projectIndex)}} style={{'--card-accent':'#c7b38a','--card-secondary':'#424b59'}}>
     {/* Float and tilt wrappers cannot overwrite the shared Blender flip transform. */}
     <div className="photoshop-card-float">
      <div className="photoshop-card-tilt" onPointerMove={center?tilt:undefined} onPointerLeave={event=>{event.currentTarget.style.setProperty('--tilt-x','0deg');event.currentTarget.style.setProperty('--tilt-y','0deg')}}>
       <div className={`works-card photoshop-card-flipper ${center&&flipped?'is-flipped':''}`} onClick={event=>{
        if(center&&!event.target.closest('button,a'))setFlipped(value=>!value)
       }}>
        <div className="works-card-face works-card-front" inert={!center||flipped}>
         <div className="works-card-glow" aria-hidden="true"/>
         <div className="works-card-top"><span className="works-card-index">{String(projectIndex+1).padStart(2,'0')} / {String(projects.length).padStart(2,'0')}</span><span className="works-card-cat">{software}</span></div>
         <div className="works-card-media works-2d-media"><img src={assetUrl(project.preview)} {...imageAttrs(project.preview)} alt={project.name} loading="lazy" decoding="async"/></div>
         <div className="works-card-footer"><div><h3>{project.name}</h3></div>{center&&<div className="works-front-actions">
          <button type="button" className="works-flip-btn" aria-label={`Flip ${project.name} to artwork details`} onClick={()=>setFlipped(true)}>Details</button>
          <button type="button" className="works-direct-link photoshop-preview-action" aria-label={`View full artwork ${project.name}`} onClick={event=>open(event,projectIndex)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M14 4h6v6M20 4 9 15M10 4H4v16h16v-6"/></svg></button>
         </div>}</div>
        </div>
        <div className="works-card-face works-card-back" inert={!center||!flipped}>
         <div className="works-back-header"><small>{software}</small><button type="button" className="works-flip-back" aria-label={`Flip ${project.name} back to artwork`} onClick={()=>setFlipped(false)}>&larr; Artwork</button></div>
         <h3>{project.name}</h3>
         <div className="photoshop-mockup-preview"><img src={assetUrl(project.preview)} {...imageAttrs(project.preview)} alt={project.name} loading="lazy" decoding="async"/></div>
         <p className="photoshop-software-label">{software} · {project.kind}</p>
         <div className="works-back-actions works-2d-actions"><button type="button" className="works-btn-3d works-2d-full-btn" onClick={event=>open(event,projectIndex)}>View Full Artwork</button></div>
        </div>
       </div>
      </div>
     </div>
    </div>
   })}</div>
   <div className="works-controls">
    <button type="button" className="works-nav-btn" onClick={()=>select(active-1)} aria-label={`Previous ${software} artwork`}><span>← Previous</span></button>
    <div className="works-indicator"><span className="works-counter" aria-live="polite">{String(active+1).padStart(2,'0')} / {String(projects.length).padStart(2,'0')}</span><div className="works-pips">{projects.map((project,projectIndex)=><button type="button" key={project.name} className={`works-pip ${projectIndex===active?'active':''}`} aria-label={`Select ${project.name}`} aria-current={projectIndex===active?'true':undefined} onClick={()=>select(projectIndex)}/>)}</div></div>
    <button type="button" className="works-nav-btn" onClick={()=>select(active+1)} aria-label={`Next ${software} artwork`}><span>Next →</span></button>
   </div>
  </div>
  <dialog ref={dialog} className="drawing-lightbox photoshop-render-lightbox" aria-label={`${heading} fullscreen gallery`} onClose={()=>setGalleryOpen(false)} onClick={event=>{if(event.target===event.currentTarget)setGalleryOpen(false)}}
   onKeyDown={event=>{if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();event.stopPropagation();go(event.key==='ArrowRight'?1:-1)}}}
   onTouchStart={event=>{const point=event.changedTouches[0];touch.current={x:point.clientX,y:point.clientY}}}
   onTouchEnd={event=>{if(!touch.current)return;const point=event.changedTouches[0],dx=point.clientX-touch.current.x,dy=point.clientY-touch.current.y;touch.current=null;if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy))go(dx<0?1:-1)}}>
   <div className="drawing-lightbox-content">
    <button type="button" className="drawing-lightbox-close" onClick={()=>setGalleryOpen(false)} aria-label={`Close ${heading} gallery`}>CLOSE [ESC]</button>
    {galleryOpen&&<><img key={gallery[index].original} src={assetUrl(gallery[index].original)} alt={gallery[index].name}/><div className="photoshop-gallery-controls"><button type="button" className="works-nav-btn" onClick={()=>go(-1)} aria-label="Previous project image">← Previous</button><p aria-live="polite">{gallery[index].name} · {index+1} / {gallery.length}</p><button type="button" className="works-nav-btn" onClick={()=>go(1)} aria-label="Next project image">Next →</button></div></>}
   </div>
  </dialog>
 </section>
}
