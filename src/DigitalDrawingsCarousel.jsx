import {useEffect,useRef,useState} from 'react'
import {ArrowUpRight} from 'lucide-react'
import DrawingGallery from './DrawingGallery.jsx'
import {imageAttrs} from './responsiveImage.js'
import {assetUrl} from './assetUrl.js'

const DRAWING_ITEMS=[
 {
  id:'scenary',
  title:'Scenary',
  file:'scenary.jpg',
  category:'Environment Study',
  accent:'#d8a948',
  secondary:'#5e451b',
  description:'Atmospheric digital landscape exploring silhouette depth, lighting mood, and horizon color harmony.'
 },
 {
  id:'sanji',
  title:'Sanji',
  file:'sanji.jpg',
  category:'Character Illustration',
  accent:'#cfa246',
  secondary:'#3b311c',
  description:'Dynamic character illustration focused on expressive lighting, silhouette readability, and fabric folds.'
 },
 {
  id:'kyros',
  title:'Kyros',
  file:'kyros from one piece.jpg',
  category:'Character Portrait',
  accent:'#b5683a',
  secondary:'#4a2819',
  description:'Detailed warrior portrait study capturing weathered armor textures, expression, and dramatic contrast.'
 },
 {
  id:'itachi',
  title:'Itachi',
  file:'itachi from naruto.jpg',
  category:'Character Illustration',
  accent:'#b82b36',
  secondary:'#47131a',
  description:'Mood-driven anime character illustration framed with restrained crimson accents and shadow composition.'
 },
 {
  id:'mage',
  title:'Mage',
  file:'mage final design.jpg',
  category:'Original Concept Art',
  accent:'#5f8fd6',
  secondary:'#22365c',
  description:'Finished original dark-fantasy spellcaster concept featuring glowing arcane energy and layered tattered robes.'
 },
 {
  id:'minion',
  title:'Minion',
  file:'minion.jpg',
  category:'Stylized Study',
  accent:'#d6b645',
  secondary:'#4f4318',
  description:'Playful stylized digital painting exploring rounded form, specular highlights, and vibrant surface rendering.'
 },
 {
  id:'hill',
  title:'Hill',
  file:'hill.jpg',
  category:'Environment Study',
  accent:'#739c6e',
  secondary:'#263b29',
  description:'Compact environmental hillscape study emphasizing atmospheric perspective and natural color gradients.'
 },
 {
  id:'mage-design-collection',
  title:'Mage Design Collection',
  file:'mage character color design.jpg',
  files:[
   'mage character color design.jpg',
   'mage character color design 2.jpg',
   'mage character design.jpg',
   'mage character.jpg'
  ],
  category:'Concept Development · 4 Works',
  accent:'#7a64d1',
  secondary:'#2f2259',
  description:'Grouped concept development sketches and color variations tracing the evolution of the original Mage character.'
 },
 {
  id:'reference-drawings',
  title:'Reference Drawings',
  file:'reference dawing.jpg',
  files:[
   'reference dawing.jpg',
   'body anotomy.jpg',
   'hand anotomy.jpg',
   'hair sample 1.jpg',
   'eyes sample 1 (20260326113925).jpg',
   'eye sample 2.jpg',
   'eye sample 3.jpg',
   'eye sample 4.jpg'
  ],
  category:'Anatomy & Eye Studies · 8 Works',
  accent:'#c98a5b',
  secondary:'#4d2e1c',
  description:'Grouped foundational studies covering anatomy proportions, hand structure, hair flow, and expressive eye rendering.'
 },
 {
  id:'zoro',
  title:'Zoro',
  file:'zoro.jpg',
  category:'Linework Illustration',
  accent:'#599c72',
  secondary:'#1d3b29',
  description:'Crisp monochrome ink-line character drawing emphasizing drapery tension, anatomy, and katana detail.'
 },
 {
  id:'snow',
  title:'Snow',
  file:'snow.jpg',
  category:'Atmospheric Illustration',
  accent:'#7396cf',
  secondary:'#243554',
  description:'Stylized moonlit windmill composition reflecting warm lantern light across calm nocturnal waters.'
 },
 {
  id:'celestial-orb',
  title:'Celestial Orb',
  file:'none.jpg',
  category:'Digital Experiment',
  accent:'#4ba3a8',
  secondary:'#193d42',
  description:'Experimental cosmic orb and water-ripple reflection study blending marbled pigments and starlight.'
 }
]

function getCircularOffset(index,active,total){
 if(total<=1)return 0
 let diff=index-active
 const half=total/2
 if(diff>half)diff-=total
 if(diff<-half)diff+=total
 return diff
}

export default function DigitalDrawingsCarousel({gallery=[],archiveId='digital-drawings',solo=false}){
 const touchStartX=useRef(null)
 const singleDialog=useRef(null)
 const groupDialog=useRef(null)
 const triggerRef=useRef(null)

 const [activeIndex,setActiveIndex]=useState(0)
 const [flipped,setFlipped]=useState(false)
 const [lightboxItem,setLightboxItem]=useState(null)
 const [activeGroup,setActiveGroup]=useState(null)

 const byName=new Map(gallery.map((item)=>[item.name,item]))
 const cards=DRAWING_ITEMS.map((spec)=>{
  const cover=byName.get(spec.file)
  const groupImages=spec.files
   ?spec.files.map((name)=>byName.get(name)).filter(Boolean)
   :null
  return {
   ...spec,
   coverSrc:cover?.src||`/artworks/digital-drawing/${encodeURIComponent(spec.file)}`,
   groupImages
  }
 })

 const total=cards.length
 const safeIndex=((activeIndex%total)+total)%total
 const currentCard=cards[safeIndex]

 useEffect(()=>{
  if(!lightboxItem)return
  const modal=singleDialog.current
  if(!modal)return
  const prevOverflow=document.body.style.overflow
  document.body.style.overflow='hidden'
  modal.showModal()
  return()=>{
   if(modal.open)modal.close()
   document.body.style.overflow=prevOverflow
   triggerRef.current?.focus()
  }
 },[lightboxItem])

 useEffect(()=>{
  if(!activeGroup)return
  const modal=groupDialog.current
  if(!modal)return
  const prevOverflow=document.body.style.overflow
  document.body.style.overflow='hidden'
  modal.showModal()
  return()=>{
   if(modal.open)modal.close()
   document.body.style.overflow=prevOverflow
   triggerRef.current?.focus()
  }
 },[activeGroup])

 const goTo=(nextIdx)=>{
  setFlipped(false)
  setActiveIndex(((nextIdx%total)+total)%total)
 }

 const step=(delta)=>goTo(safeIndex+delta)

 const openCardArtwork=(card,event)=>{
  triggerRef.current=event?.currentTarget||null
  if(card.groupImages&&card.groupImages.length>0){
   setActiveGroup(card)
  }else{
   setLightboxItem(card)
  }
 }

 const handleKeyDown=(event)=>{
  const tag=event.target.tagName
  if(tag==='A'||tag==='BUTTON')return
  if(event.key==='ArrowLeft'){
   event.preventDefault()
   step(-1)
  }else if(event.key==='ArrowRight'){
   event.preventDefault()
   step(1)
  }else if(event.key==='Enter'||event.key===' '){
   event.preventDefault()
   setFlipped((prev)=>!prev)
  }
 }

 const handleTouchStart=(event)=>{
  touchStartX.current=event.changedTouches?.[0]?.clientX??null
 }

 const handleTouchEnd=(event)=>{
  if(touchStartX.current===null)return
  const endX=event.changedTouches?.[0]?.clientX??touchStartX.current
  const delta=endX-touchStartX.current
  touchStartX.current=null
  if(Math.abs(delta)>42){
   step(delta<0?1:-1)
  }
 }

 const handleTilt=(event)=>{
  const card=event.currentTarget
  const rect=card.getBoundingClientRect()
  const nx=((event.clientX-rect.left)/Math.max(rect.width,1)-0.5)*2
  const ny=((event.clientY-rect.top)/Math.max(rect.height,1)-0.5)*2
  card.style.setProperty('--tilt-x',`${(-ny*6).toFixed(2)}deg`)
  card.style.setProperty('--tilt-y',`${(nx*7).toFixed(2)}deg`)
 }

 const resetTilt=(event)=>{
  const card=event.currentTarget
  card.style.setProperty('--tilt-x','0deg')
  card.style.setProperty('--tilt-y','0deg')
 }

 return <div
  className={`works-2d-section ${solo?'is-solo':''}`}
  style={{
   '--works-accent':currentCard.accent,
   '--works-secondary':currentCard.secondary
  }}
 >
  <div className="works-2d-head">
   <div>
    <small className="works-kicker">2D // DIGITAL DRAWINGS &amp; STUDIES</small>
    <h3 className="works-2d-title">Digital Drawings<span>.</span></h3>
    <p className="works-2d-sub">Illustrations, character concepts, and anatomy studies across all {gallery.length||22} works.</p>
   </div>
   <a className="works-2d-archive-link" href={`#project/${archiveId}`} data-project-id={archiveId}>
    <span>Open Full 22-Image Archive</span>
    <svg viewBox="0 0 24 12" aria-hidden="true"><path d="M1 6h21M17 1l5 5-5 5"/></svg>
   </a>
  </div>

  <div
   className="works-carousel-shell"
   tabIndex={0}
   role="region"
   aria-roledescription="carousel"
   aria-label="Digital drawings interactive carousel"
   onKeyDown={handleKeyDown}
   onTouchStart={handleTouchStart}
   onTouchEnd={handleTouchEnd}
  >
   <div className="works-stage">
    {cards.map((card,idx)=>{
     const offset=getCircularOffset(idx,safeIndex,total)
     const isCenter=offset===0
     const isPrev=offset===-1
     const isNext=offset===1
     const isVisible=isCenter||isPrev||isNext

     let slotClass='works-slot-hidden'
     if(isCenter)slotClass='works-slot-center'
     else if(isPrev)slotClass='works-slot-prev'
     else if(isNext)slotClass='works-slot-next'

     return <div
      key={card.id}
      className={`works-card-slot ${slotClass}`}
      aria-hidden={!isVisible}
      style={{
       '--card-accent':card.accent,
       '--card-secondary':card.secondary
      }}
      onClick={()=>{
       if(isPrev)step(-1)
       else if(isNext)step(1)
      }}
     >
      <div
       className={`works-card ${isCenter&&flipped?'is-flipped':''}`}
       onPointerMove={isCenter&&!flipped?handleTilt:undefined}
       onPointerLeave={isCenter?resetTilt:undefined}
      >
       {/* CARD FRONT */}
       <div className="works-card-face works-card-front">
        <div className="works-card-glow" aria-hidden="true"/>
        <div className="works-card-top">
         <span className="works-card-index">{String(idx+1).padStart(2,'0')} / {String(total).padStart(2,'0')}</span>
         <span className="works-card-cat">{card.category}</span>
        </div>
        <div className="works-card-media works-2d-media">
         <img
          src={assetUrl(card.coverSrc)}
          {...imageAttrs(card.coverSrc)}
          alt={card.title}
          loading={isVisible?'eager':'lazy'}
          decoding="async"
         />
        </div>
        <div className="works-card-footer">
         <div>
          <h3>{card.title}</h3>
         </div>
         {isCenter&&(
          <div className="works-front-actions">
           <button
            type="button"
            className="works-flip-btn"
            onClick={(e)=>{e.stopPropagation();setFlipped(true)}}
           >
            Details
           </button>
           <button
            type="button"
            className="works-direct-link"
            aria-label={`View full ${card.title}`}
            onClick={(e)=>{e.stopPropagation();openCardArtwork(card,e)}}
           >
            <ArrowUpRight size={15} strokeWidth={1.75} aria-hidden="true"/>
           </button>
          </div>
         )}
        </div>
       </div>

       {/* CARD BACK */}
       <div className="works-card-face works-card-back">
        <div className="works-back-header">
         <small>{card.category}</small>
         <button
          type="button"
          className="works-flip-back"
          onClick={(e)=>{e.stopPropagation();setFlipped(false)}}
          aria-label="Flip back to artwork"
         >
          &larr; Cover
         </button>
        </div>
        <h3>{card.title}</h3>
        <p className="works-back-desc">{card.description}</p>
        {card.groupImages&&(
         <div className="works-2d-group-strip" aria-hidden="true">
          {card.groupImages.slice(0,4).map((img)=>(
           <img key={img.src} src={assetUrl(img.src)} {...imageAttrs(img.src,'90px',false)} alt="" loading="lazy" decoding="async"/>
          ))}
         </div>
        )}
        <div className="works-back-actions works-2d-actions">
         <button
          type="button"
          className="works-btn-3d works-2d-full-btn"
          onClick={(e)=>{e.stopPropagation();openCardArtwork(card,e)}}
         >
          {card.groupImages?`View Full Artwork (${card.groupImages.length})`:'View Full Artwork'}
         </button>
        </div>
       </div>
      </div>
     </div>
    })}
   </div>

   <div className="works-controls">
    <button type="button" className="works-nav-btn" onClick={()=>step(-1)} aria-label="Previous drawing">
     <svg viewBox="0 0 24 12" aria-hidden="true"><path d="M23 6H2M7 1 2 6l5 5"/></svg>
     <span>Prev</span>
    </button>

    <div className="works-indicator" aria-label="Digital drawing index">
     <span className="works-counter">{String(safeIndex+1).padStart(2,'0')} / {String(total).padStart(2,'0')}</span>
     <div className="works-pips">
      {cards.map((item,idx)=>(
       <button
        key={item.id}
        type="button"
        className={`works-pip ${idx===safeIndex?'active':''}`}
        onClick={()=>goTo(idx)}
        aria-label={`Select ${item.title}`}
        aria-current={idx===safeIndex?'true':undefined}
       />
      ))}
     </div>
    </div>

    <button type="button" className="works-nav-btn" onClick={()=>step(1)} aria-label="Next drawing">
     <span>Next</span>
     <svg viewBox="0 0 24 12" aria-hidden="true"><path d="M1 6h21M17 1l5 5-5 5"/></svg>
    </button>
   </div>
  </div>

  {/* Fullscreen single artwork lightbox reusing DrawingGallery styles */}
  <dialog
   className="drawing-lightbox"
   ref={singleDialog}
   aria-label="Enlarged digital artwork"
   onClose={()=>setLightboxItem(null)}
   onClick={(event)=>{if(event.target===event.currentTarget)setLightboxItem(null)}}
  >
   <div className="drawing-lightbox-content">
    <button
     type="button"
     className="drawing-lightbox-close"
     onClick={()=>setLightboxItem(null)}
     aria-label="Close enlarged artwork"
    >
     CLOSE [ESC]
    </button>
    {lightboxItem&&(
     <>
      <img src={assetUrl(lightboxItem.coverSrc)} alt={lightboxItem.title}/>
      <p>{lightboxItem.title} &middot; {lightboxItem.category}</p>
     </>
    )}
   </div>
  </dialog>

  {/* Fullscreen grouped collection gallery reusing DrawingGallery component */}
  <dialog
   className="drawing-lightbox drawing-collection-modal"
   ref={groupDialog}
   aria-label={activeGroup?`${activeGroup.title} gallery`:'Artwork collection gallery'}
   onClose={()=>setActiveGroup(null)}
   onClick={(event)=>{if(event.target===event.currentTarget)setActiveGroup(null)}}
  >
   <div className="drawing-lightbox-content drawing-collection-content">
    <button
     type="button"
     className="drawing-lightbox-close"
     onClick={()=>setActiveGroup(null)}
     aria-label="Close collection gallery"
    >
     CLOSE [ESC]
    </button>
    {activeGroup&&(
     <>
      <div className="drawing-collection-head">
       <small>{activeGroup.category}</small>
       <h3>{activeGroup.title}</h3>
       <p>{activeGroup.description}</p>
      </div>
      <DrawingGallery images={activeGroup.groupImages}/>
     </>
    )}
   </div>
  </dialog>
 </div>
}
