import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {ArrowUpRight} from 'lucide-react'
import gsap from 'gsap'
import {ScrollTrigger} from 'gsap/ScrollTrigger'
import DigitalDrawingsCarousel from './DigitalDrawingsCarousel.jsx'
import BlenderArtworkCarousel from './BlenderArtworkCarousel.jsx'
import UnrealProjectX from './UnrealProjectX.jsx'
import PhotoshopCreations from './PhotoshopCreations.jsx'
import IllustratorMockups from './IllustratorMockups.jsx'
import './WorksCollection.css'
import {imageAttrs, GRID_SIZES} from './responsiveImage.js'
import {assetUrl} from './assetUrl.js'

gsap.registerPlugin(ScrollTrigger)

const ARTWORK_THEMES={
 'yazhi':{primary:'#d8a948',secondary:'#6e4e18',label:'Royal Gold'},
 'spore-king':{primary:'#d6b84c',secondary:'#2c5938',label:'Spore & Moss'},
 'totem-warden':{primary:'#d4833b',secondary:'#5c3820',label:'Warm Amber'},
 'deadpool':{primary:'#cc313b',secondary:'#5c1117',label:'Crimson Red'},
 'ronin':{primary:'#a62e38',secondary:'#6a7987',label:'Dark Red & Steel'},
 'doctor-doom':{primary:'#32945e',secondary:'#143d27',label:'Emerald Green'},
 'imaginary-model-1':{primary:'#8b61cc',secondary:'#3b245e',label:'Atmospheric Violet'},
 'faceless-mourner':{primary:'#942d35',secondary:'#3d1216',label:'Horror Crimson'},
 'black-panther':{primary:'#7b4bc9',secondary:'#321b5c',label:'Royal Purple'},
 'batman':{primary:'#38619e',secondary:'#152642',label:'Midnight Blue'},
 'spider-man':{primary:'#cc333d',secondary:'#286de0',label:'Red & Electric Blue'},
 'toothless':{primary:'#6094cf',secondary:'#223a5c',label:'Moonlight Blue'},
 'digital-drawings':{primary:'#d8c5a0',secondary:'#8a2b34',label:'Studio Ivory'}
}

function displayTitle(project){
 return project.subtitle?`${project.title} — ${project.subtitle}`:project.title
}

function getCircularOffset(index,active,total){
 if(total<=1)return 0
 let diff=index-active
 const half=total/2
 if(diff>half)diff-=total
 if(diff<-half)diff+=total
 return diff
}

const FILTER_LABELS={'All':'All','3D':'3D','2D':'2D','Blender':'Blender','Unreal Engine':'Unreal','Photoshop Design':'Photoshop','Illustrator Mockups':'Illustrator'}

export default function WorksCollection({projects,filter,setFilter,onOpenViewer}){
 const sectionRef=useRef(null)
 const touchStartX=useRef(null)
 const [activeIndex,setActiveIndex]=useState(0)
 const [flipped,setFlipped]=useState(false)
 const [showAllGrid,setShowAllGrid]=useState(false)
 const [inView,setInView]=useState(false)

 const works3D=projects.filter((p)=>p.type==='3D')
 const works2D=projects.filter((p)=>p.type==='2D')
 const digitalArchive=works2D.find((p)=>p.id==='digital-drawings')||works2D[0]

 // 3D carousel strictly maintains the 12 ordered 3D works; 2D uses DigitalDrawingsCarousel
 const carouselItems=works3D
 const gridItems=filter==='All'||filter==='3D'?works3D:filter==='2D'?works2D:[]
 const total=carouselItems.length
 const safeIndex=total>0?((activeIndex%total)+total)%total:0
 const currentProject=carouselItems[safeIndex]
 const activeTheme=ARTWORK_THEMES[currentProject?.id]||ARTWORK_THEMES.yazhi

 useEffect(()=>{
  setActiveIndex(0)
  setFlipped(false)
 },[filter])

 useEffect(()=>{
  const el=sectionRef.current
  if(!el)return
  const observer=new IntersectionObserver(([entry])=>{
   setInView(entry.isIntersecting)
  },{rootMargin:'120px'})
  observer.observe(el)
  return()=>observer.disconnect()
 },[])

 useLayoutEffect(()=>{
  const el=sectionRef.current
  if(!el)return

  const mm=gsap.matchMedia()
  const ctx=gsap.context(()=>{
   mm.add('(prefers-reduced-motion: no-preference)',()=>{
    gsap.from('.works-header-reveal',{
     y:24,
     opacity:0,
     duration:0.8,
     stagger:0.09,
     ease:'power2.out',
     scrollTrigger:{
      trigger:el,
      start:'top 82%',
      once:true
     }
    })
   })
  },el)

  const refreshId=requestAnimationFrame(()=>ScrollTrigger.refresh())
  return()=>{
   cancelAnimationFrame(refreshId)
   mm.revert()
   ctx.revert()
  }
 },[])

 const goTo=(nextIdx)=>{
  if(total<=1)return
  setFlipped(false)
  setActiveIndex(((nextIdx%total)+total)%total)
 }

 const step=(delta)=>goTo(safeIndex+delta)

 const handleKeyDown=(event)=>{
  if(showAllGrid)return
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

 return <section
  id="works"
  className="works-sanctum"
  ref={sectionRef}
  data-inview={inView}
  style={{
   '--works-accent':activeTheme.primary,
   '--works-secondary':activeTheme.secondary
  }}
  aria-labelledby="works-heading"
 >
  <div className="works-ambient-glow" aria-hidden="true"/>

  <div className="works-head">
   <div>
    <small className="works-kicker works-header-reveal">03 // ARTWORK SANCTUM &amp; COLLECTION</small>
    <h2 id="works-heading" className="works-header-reveal">Selected works<span>.</span></h2>
    <p className="works-subtitle works-header-reveal">Explore character sculpts, creature designs, and 2D studies in curated gallery order.</p>
   </div>

   <div className="works-toolbar works-header-reveal">
    <div className="filters works-filters" role="group" aria-label="Filter works by medium">
     {['All','3D','2D','Blender','Unreal Engine','Photoshop Design','Illustrator Mockups'].map((f)=>(
      <button
       key={f}
       type="button"
       className={filter===f?'active':''}
       onClick={()=>setFilter(f)}
      >
       {FILTER_LABELS[f]||f}
      </button>
     ))}
    </div>
    <button
     type="button"
     className={`works-view-toggle ${showAllGrid?'active':''}`}
     onClick={()=>setShowAllGrid((v)=>!v)}
     aria-expanded={showAllGrid}
    >
     {showAllGrid?'Carousel View':'View All Works'}
    </button>
   </div>
  </div>

  {!showAllGrid&&(filter==='All'||filter==='3D')&&total>0?(
   <div
    className="works-carousel-shell"
    tabIndex={0}
    role="region"
    aria-roledescription="carousel"
    aria-label="Interactive 3D artwork collection"
    onKeyDown={handleKeyDown}
    onTouchStart={handleTouchStart}
    onTouchEnd={handleTouchEnd}
   >
    <div className="works-stage">
     {carouselItems.map((project,idx)=>{
      const offset=getCircularOffset(idx,safeIndex,total)
      const isCenter=offset===0
      const isPrev=offset===-1
      const isNext=offset===1
      const isVisible=isCenter||isPrev||isNext
      const theme=ARTWORK_THEMES[project.id]||ARTWORK_THEMES.yazhi
      const title=displayTitle(project)

      let slotClass='works-slot-hidden'
      if(isCenter)slotClass='works-slot-center'
      else if(isPrev)slotClass='works-slot-prev'
      else if(isNext)slotClass='works-slot-next'

      return <div
       key={project.id}
       className={`works-card-slot ${slotClass}`}
       aria-hidden={!isVisible}
       style={{
        '--card-accent':theme.primary,
        '--card-secondary':theme.secondary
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
          <span className="works-card-cat">{project.category}</span>
         </div>
         <div className="works-card-media">
          {project.image&&(
           <img
            src={assetUrl(`/artworks/${project.image}`)}
            alt={title}
            loading={isVisible?'eager':'lazy'}
            decoding="async"
           />
          )}
         </div>
         <div className="works-card-footer">
          <div>
           <h3>{title}</h3>
          </div>
          {isCenter&&(
           <div className="works-front-actions">
            <button
             type="button"
             className="works-flip-btn"
             onClick={(e)=>{e.stopPropagation();setFlipped(true)}}
            >
             Details &amp; 3D
            </button>
            <a
             className="works-direct-link"
             href={`#project/${project.id}`}
             data-project-id={project.id}
             aria-label={`Open ${title} project`}
             onClick={(e)=>e.stopPropagation()}
            >
             <ArrowUpRight size={15} strokeWidth={1.75} aria-hidden="true"/>
            </a>
           </div>
          )}
         </div>
        </div>

        {/* CARD BACK */}
        <div className="works-card-face works-card-back">
         <div className="works-back-header">
          <small>{project.category}</small>
          <button
           type="button"
           className="works-flip-back"
           onClick={(e)=>{e.stopPropagation();setFlipped(false)}}
           aria-label="Flip back to artwork cover"
          >
           &larr; Cover
          </button>
         </div>
         <h3>{title}</h3>
         <p className="works-back-desc">
          {project.description||'Sculpted character and creature showcase with interactive real-time 3D inspection.'}
         </p>
         <div className="works-back-meta">
          <span>Atmosphere: {theme.label}</span>
          {project.status&&<span>{project.status}</span>}
         </div>
         <div className="works-back-actions">
          <a
           className="works-btn-view"
           href={`#project/${project.id}`}
           data-project-id={project.id}
          >
           View Project
          </a>
          {project.model?(
           <button
            type="button"
            className="works-btn-3d"
            onClick={(e)=>{e.stopPropagation();onOpenViewer(project.id)}}
           >
            Open 3D Viewer
           </button>
          ):(
           <a
            className="works-btn-3d"
            href={`#project/${project.id}`}
            data-project-id={project.id}
           >
            Open Gallery
           </a>
          )}
         </div>
        </div>
       </div>
      </div>
     })}
    </div>

    <div className="works-controls">
     <button type="button" className="works-nav-btn" onClick={()=>step(-1)} aria-label="Previous artwork" disabled={total<=1}>
      <svg viewBox="0 0 24 12" aria-hidden="true"><path d="M23 6H2M7 1 2 6l5 5"/></svg>
      <span>Prev</span>
     </button>

     <div className="works-indicator" aria-label="Artwork index">
      <span className="works-counter">{String(safeIndex+1).padStart(2,'0')} / {String(total).padStart(2,'0')}</span>
      <div className="works-pips">
       {carouselItems.map((item,idx)=>(
        <button
         key={item.id}
         type="button"
         className={`works-pip ${idx===safeIndex?'active':''}`}
         onClick={()=>goTo(idx)}
         aria-label={`Select ${displayTitle(item)}`}
         aria-current={idx===safeIndex?'true':undefined}
        />
       ))}
      </div>
     </div>

     <button type="button" className="works-nav-btn" onClick={()=>step(1)} aria-label="Next artwork" disabled={total<=1}>
      <span>Next</span>
      <svg viewBox="0 0 24 12" aria-hidden="true"><path d="M1 6h21M17 1l5 5-5 5"/></svg>
     </button>
    </div>
   </div>
  ):showAllGrid&&gridItems.length>0?(
   <div className="works-recruiter-grid">
    {gridItems.map((project,idx)=>{
     const theme=ARTWORK_THEMES[project.id]||ARTWORK_THEMES.yazhi
     const title=displayTitle(project)
     return <article
      key={project.id}
      className="works-grid-card"
      style={{'--card-accent':theme.primary,'--card-secondary':theme.secondary}}
     >
      <a className="works-grid-media" href={`#project/${project.id}`} data-project-id={project.id}>
       <span className="works-grid-num">{String(idx+1).padStart(2,'0')}</span>
       {project.image&&<img src={assetUrl(`/artworks/${project.image}`)} {...imageAttrs(`/artworks/${project.image}`,GRID_SIZES)} alt={title} loading="lazy" decoding="async"/>}
      </a>
      <div className="works-grid-body">
       <small>{project.category}</small>
       <h3>{title}</h3>
       <div className="works-grid-actions">
        <a className="works-grid-view" href={`#project/${project.id}`} data-project-id={project.id}>View Project</a>
        {project.model&&(
         <button type="button" className="works-grid-3d" onClick={()=>onOpenViewer(project.id)}>
          3D Viewer
         </button>
        )}
       </div>
      </div>
     </article>
    })}
   </div>
  ):null}

  {(filter==='All'||filter==='Blender')&&<BlenderArtworkCarousel solo={filter==='Blender'} grid={showAllGrid}/>}

  {(filter==='All'||filter==='Unreal Engine')&&<UnrealProjectX solo={filter==='Unreal Engine'}/>}

  {(filter==='All'||filter==='Photoshop Design')&&<PhotoshopCreations solo={filter==='Photoshop Design'}/>}

  {(filter==='All'||filter==='Illustrator Mockups')&&<IllustratorMockups solo={filter==='Illustrator Mockups'}/>}

  {showAllGrid&&filter==='All'&&digitalArchive&&<div className="works-recruiter-grid">
   <article className="works-grid-card">
    <a className="works-grid-media" href={`#project/${digitalArchive.id}`} data-project-id={digitalArchive.id}>
     {digitalArchive.image&&<img src={assetUrl(`/artworks/${digitalArchive.image}`)} {...imageAttrs(`/artworks/${digitalArchive.image}`,GRID_SIZES)} alt={digitalArchive.title} loading="lazy" decoding="async"/>}
    </a>
    <div className="works-grid-body"><small>{digitalArchive.category}</small><h3>{digitalArchive.title}</h3><a className="works-grid-view" href={`#project/${digitalArchive.id}`} data-project-id={digitalArchive.id}>View Project</a></div>
   </article>
  </div>}

  {/* Digital Drawings 3-Card Interactive Flip Carousel */}
  {!showAllGrid&&(filter==='All'||filter==='2D')&&digitalArchive&&(
   <DigitalDrawingsCarousel gallery={digitalArchive.gallery} archiveId={digitalArchive.id} solo={filter==='2D'}/>
  )}
 </section>
}
