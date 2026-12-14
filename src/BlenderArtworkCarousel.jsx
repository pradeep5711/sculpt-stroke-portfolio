import {useEffect,useRef,useState} from 'react'
import {ArrowUpRight} from 'lucide-react'
import artworks from './blenderArtworks.js'
import './BlenderArtworkCarousel.css'
import {imageAttrs, GRID_SIZES} from './responsiveImage.js'
import {assetUrl} from './assetUrl.js'

export default function BlenderArtworkCarousel({solo=false,grid=false}){
 const [active,setActive]=useState(0),[flipped,setFlipped]=useState(false),[preview,setPreview]=useState(null)
 const dialog=useRef(null),trigger=useRef(null),touch=useRef(null),swiped=useRef(false)
 const total=artworks.length
 const go=index=>{setActive((index+total)%total);setFlipped(false)}
 const open=(art,event)=>{trigger.current=event.currentTarget;setPreview(art)}
 useEffect(()=>{
  if(!preview)return
  const modal=dialog.current,overflow=document.body.style.overflow
  document.body.style.overflow='hidden';modal.showModal()
  return()=>{if(modal.open)modal.close();document.body.style.overflow=overflow;trigger.current?.focus({preventScroll:true})}
 },[preview])
 const tilt=event=>{
  if(event.pointerType==='touch'||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const card=event.currentTarget,rect=card.getBoundingClientRect()
  card.style.setProperty('--tilt-x',`${-(event.clientY-rect.top-rect.height/2)/rect.height*12}deg`)
  card.style.setProperty('--tilt-y',`${(event.clientX-rect.left-rect.width/2)/rect.width*14}deg`)
 }
 const clearTilt=event=>{event.currentTarget.style.setProperty('--tilt-x','0deg');event.currentTarget.style.setProperty('--tilt-y','0deg')}
 return <section className={`works-2d-section blender-creations ${solo?'is-solo':''}`} aria-labelledby="blender-heading" style={{'--works-accent':'#cba16a','--works-secondary':'#594023'}}>
  <div className="works-2d-head"><div>
   <small className="works-kicker">BLENDER // RENDERED ARTWORK</small>
   <h3 id="blender-heading" className="works-2d-title">Blender Creations<span>.</span></h3>
   <p className="works-2d-sub">Seven rendered artworks. Explore the collection and open each original image.</p>
  </div></div>
  {grid?<div className="works-recruiter-grid">{artworks.map(art=><article className="works-grid-card" key={art.id}>
   <button type="button" className="works-grid-media blender-grid-preview" onClick={event=>open(art,event)} aria-label={`Preview ${art.title}`}><img src={assetUrl(art.image)} {...imageAttrs(art.image,GRID_SIZES)} alt={art.title} loading="lazy" decoding="async"/></button>
   <div className="works-grid-body"><small>Blender Artwork</small><h3>{art.title}</h3><button type="button" className="works-btn-view" onClick={event=>open(art,event)}>View Full Artwork</button></div>
  </article>)}</div>:<div className="works-carousel-shell" tabIndex={0} role="region" aria-roledescription="carousel" aria-label="Blender artwork collection"
   onKeyDown={event=>{
    if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();go(active+(event.key==='ArrowRight'?1:-1))}
    else if(event.target===event.currentTarget&&(event.key==='Enter'||event.key===' ')){event.preventDefault();setFlipped(value=>!value)}
   }}
   onTouchStart={event=>{const point=event.changedTouches[0];touch.current={x:point.clientX,y:point.clientY};swiped.current=false}}
   onTouchEnd={event=>{if(!touch.current)return;const point=event.changedTouches[0],dx=point.clientX-touch.current.x,dy=point.clientY-touch.current.y;touch.current=null;if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)){swiped.current=true;go(active+(dx<0?1:-1))}}}
   onClickCapture={event=>{if(swiped.current){event.preventDefault();event.stopPropagation();swiped.current=false}}}
  >
   <div className="works-stage">{artworks.map((art,index)=>{
    let offset=(index-active+total)%total;if(offset>total/2)offset-=total
    const center=offset===0,visible=Math.abs(offset)<=1
    const slot=center?'center':offset===-1?'prev':offset===1?'next':'hidden'
    return <div className={`works-card-slot works-slot-${slot}`} key={art.id} aria-hidden={!visible} onClick={()=>{if(visible&&!center)go(index)}} style={{'--card-accent':'#cba16a','--card-secondary':'#594023'}}>
     <div className={`works-card ${center&&flipped?'is-flipped':''}`} onPointerMove={center&&!flipped?tilt:undefined} onPointerLeave={clearTilt}>
      <div className="works-card-face works-card-front" inert={!center||flipped}>
       <div className="works-card-glow" aria-hidden="true"/>
       <div className="works-card-top"><span className="works-card-index">{String(index+1).padStart(2,'0')} / 07</span><span className="works-card-cat">Blender Artwork</span></div>
       <div className="works-card-media works-2d-media"><img src={assetUrl(art.image)} {...imageAttrs(art.image)} alt={art.title} loading={visible?'eager':'lazy'} decoding="async"/></div>
       <div className="works-card-footer"><h3>{art.title}</h3>{center&&<div className="works-front-actions">
        <button type="button" className="works-flip-btn" onClick={event=>{event.stopPropagation();setFlipped(true)}}>Details</button>
        <button type="button" className="works-direct-link" aria-label={`View full ${art.title}`} onClick={event=>{event.stopPropagation();open(art,event)}}><ArrowUpRight size={15} strokeWidth={1.75} aria-hidden="true"/></button>
       </div>}</div>
      </div>
      <div className="works-card-face works-card-back" inert={!center||!flipped}>
       <div className="works-back-header"><small>Blender Artwork</small><button type="button" className="works-flip-back" onClick={()=>setFlipped(false)}>&larr; Cover</button></div>
       <h3>{art.title}</h3><p className="works-back-desc">Rendered Blender artwork. View the original image at full resolution.</p>
       <div className="works-back-actions works-2d-actions"><button type="button" className="works-btn-3d works-2d-full-btn" onClick={event=>open(art,event)}>View Full Artwork</button></div>
      </div>
     </div>
    </div>
   })}</div>
   <div className="works-controls">
    <button type="button" className="works-nav-btn" onClick={()=>go(active-1)} aria-label="Previous Blender artwork"><span>← Prev</span></button>
    <div className="works-indicator"><span className="works-counter" aria-live="polite">{String(active+1).padStart(2,'0')} / 07 — {artworks[active].title}</span><div className="works-pips">{artworks.map((art,index)=><button key={art.id} type="button" className={`works-pip ${index===active?'active':''}`} aria-label={`Select ${art.title}`} aria-current={index===active?'true':undefined} onClick={()=>go(index)}/>)}</div></div>
    <button type="button" className="works-nav-btn" onClick={()=>go(active+1)} aria-label="Next Blender artwork"><span>Next →</span></button>
   </div>
  </div>}
  <dialog className="drawing-lightbox blender-lightbox" ref={dialog} aria-label={preview?`${preview.title} original artwork`:'Original Blender artwork'} onClose={()=>setPreview(null)} onClick={event=>{if(event.target===event.currentTarget)setPreview(null)}}>
   <div className="drawing-lightbox-content"><button type="button" className="drawing-lightbox-close" onClick={()=>setPreview(null)} aria-label="Close original artwork">CLOSE [ESC]</button>
    {preview&&<><img src={assetUrl(preview.original)} alt={preview.title}/><p>{preview.title} · Blender Artwork</p></>}
   </div>
  </dialog>
 </section>
}
