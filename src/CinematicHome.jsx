import {Component,lazy,Suspense,useEffect,useLayoutEffect,useRef,useState} from 'react'
import useMobileRendering from './useMobileRendering.js'
import {assetUrl} from './assetUrl.js'
import './CinematicHome.css'



const Environment=lazy(()=>import('./HomeEnvironment.jsx'))
const FOG_URL=assetUrl('/artworks/hero/hero-fog.webp')

class EnvironmentBoundary extends Component{
 state={failed:false}
 static getDerivedStateFromError(){return {failed:true}}
 componentDidCatch(){this.props.onError?.()}
 render(){return this.state.failed?null:this.props.children}
}

function LandscapeFallback(){
 return <svg className="cinema-fallback" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs>
   <linearGradient id="home-sky" x2="0" y2="1"><stop stopColor="#0a0c11"/><stop offset=".62" stopColor="#181a22"/><stop offset="1" stopColor="#351319"/></linearGradient>
   <radialGradient id="home-crimson-moon" cx="66%" cy="40%" r="34%"><stop offset="0%" stopColor="#d9323c" stopOpacity=".88"/><stop offset="50%" stopColor="#8c1822" stopOpacity=".52"/><stop offset="100%" stopColor="#0a0c11" stopOpacity="0"/></radialGradient>
   <linearGradient id="home-grey-fog" x2="0" y2="1"><stop offset="0%" stopColor="#464b58" stopOpacity="0"/><stop offset="55%" stopColor="#464b58" stopOpacity=".46"/><stop offset="100%" stopColor="#161418" stopOpacity=".88"/></linearGradient>
  </defs>
  <path fill="url(#home-sky)" d="M0 0h1600v1000H0z"/>
  <path fill="url(#home-crimson-moon)" d="M0 0h1600v1000H0z"/>
  <circle cx="1056" cy="400" r="215" fill="#a8212a" opacity=".76"/>
  <path fill="#171921" d="M0 760C220 695 410 745 640 700C890 650 1170 715 1600 660V1000H0Z"/>
  <path fill="#101218" d="M0 845C280 810 540 855 820 808C1110 762 1360 798 1600 835V1000H0Z"/>
  <path fill="url(#home-grey-fog)" d="M0 640h1600v360H0z"/>
 </svg>
}

export default function CinematicHome(){
 const mobile=useMobileRendering()
 const host=useRef(null)
 const heroStage=useRef(null)
 const [mountEnvironment,setMountEnvironment]=useState(false)
 const [environmentFailed,setEnvironmentFailed]=useState(false)
 const [inView,setInView]=useState(true)

 useEffect(()=>{
  const el=heroStage.current
  if(!el)return
  const observer=new IntersectionObserver(([entry])=>{
   setInView(entry.isIntersecting)
   if(entry.isIntersecting&&!mobile)setMountEnvironment(true)
  },{rootMargin:'120px'})
  observer.observe(el)
  return()=>observer.disconnect()
 },[mobile])

 useLayoutEffect(()=>{
  const root=host.current
  if(!root)return

  if(mobile)return
  let disposed=false,cleanup=()=>{}
  Promise.all([import('gsap'),import('gsap/ScrollTrigger')]).then(([g,s])=>{
  if(disposed)return
  const gsap=g.default,ScrollTrigger=s.ScrollTrigger
  gsap.registerPlugin(ScrollTrigger)
  const mm=gsap.matchMedia()
  const ctx=gsap.context(()=>{
   mm.add({
    reduceMotion:'(prefers-reduced-motion: reduce)',
    motion:'(prefers-reduced-motion: no-preference)'
   },(media)=>{
    const {reduceMotion}=media.conditions
    if(reduceMotion){
     gsap.set(root.querySelectorAll('.cinema-topline, .cinema-eyebrow, .cinema-title-line, .cinema-role, .cinema-actions, .cinema-caption, .cinema-bottom'),{
      clearProps:'transform,opacity'
     })
     return
    }

    const intro=gsap.timeline({defaults:{ease:'power3.out'}})
    intro
     .from('.cinema-topline',{y:12,opacity:0,duration:0.7})
     .from('.cinema-eyebrow',{y:16,opacity:0,duration:0.65},'-=0.45')
     .from('.cinema-title-line',{yPercent:108,opacity:0,duration:0.95,stagger:0.13},'-=0.4')
     .from('.cinema-role',{y:16,opacity:0,duration:0.7},'-=0.55')
     .from('.cinema-actions',{y:18,opacity:0,duration:0.7},'-=0.55')
     .from('.cinema-caption, .cinema-bottom',{y:12,opacity:0,duration:0.7},'-=0.6')

    if(heroStage.current){
     const heroScroll={
      trigger:heroStage.current,
      start:'top top',
      end:'bottom top',
      scrub:0.6
     }

     gsap.to('.cinema-world',{yPercent:9,scale:1.06,ease:'none',scrollTrigger:heroScroll})
     gsap.fromTo('.cinema-copy',{yPercent:0,scale:1,opacity:1},{
      yPercent:-14,
      scale:0.96,
      opacity:0.18,
      ease:'none',
      immediateRender:false,
      scrollTrigger:heroScroll
     })
     gsap.to('.cinema-caption',{yPercent:-14,opacity:0.2,ease:'none',scrollTrigger:heroScroll})
    }
   })
  },root)

  const refreshId=requestAnimationFrame(()=>ScrollTrigger.refresh())
  cleanup=()=>{
   cancelAnimationFrame(refreshId)
   mm.revert()
   ctx.revert()
  }
  }).catch(error=>console.warn('Hero motion unavailable; artwork remains visible.',error))
  return()=>{disposed=true;cleanup()}
 },[mobile])

 return <section id="home" className="cinema-home" aria-labelledby="cinema-name" ref={host}>
  <div className="cinema-hero-stage" ref={heroStage} data-inview={inView} style={{'--hero-fog':`url("${FOG_URL}")`}}>
   <div className="cinema-world" aria-hidden="true">
    <LandscapeFallback/>
    {(mobile||environmentFailed)&&<div className="cinema-static-art">
     <img className="static-ao" src={assetUrl(mobile?'/artworks/hero/mobile/kairo-ao.webp':'/artworks/hero/kairo-ao.webp')} alt="" width="640" height="681"/>
     <img className="static-wire" src={assetUrl(mobile?'/artworks/hero/mobile/kairo-wireframe.webp':'/artworks/hero/kairo-wireframe.webp')} alt="" width="640" height="681"/>
     <img className="static-textured" src={assetUrl(mobile?'/artworks/hero/mobile/kairo-textured.webp':'/artworks/hero/kairo-textured.webp')} alt="" width="640" height="681" fetchPriority="high"/>
     <div className="static-mist"/>
    </div>}
    {mountEnvironment&&!mobile&&!environmentFailed&&<EnvironmentBoundary onError={()=>setEnvironmentFailed(true)}><Suspense fallback={null}><Environment onUnsupported={()=>setEnvironmentFailed(true)}/></Suspense></EnvironmentBoundary>}
   </div>

   <div className="cinema-fog" aria-hidden="true"><span className="cinema-fog-layer cinema-fog-a"/><span className="cinema-fog-layer cinema-fog-b"/></div>
   <div className="cinema-shade" aria-hidden="true"/>
   <div className="cinema-grain" aria-hidden="true"/>

   <div className="cinema-topline">
    <span>SCULPT &times; STROKE</span>
    <span>PORTFOLIO // 2026</span>
   </div>

   <div className="cinema-hero-grid">
    <div className="cinema-copy">
     <p className="cinema-eyebrow cinema-artist-name"><span aria-hidden="true"/>Pradeep Rajan</p>
     <h1 id="cinema-name" className="cinema-title">
      <span className="cinema-title-mask"><span className="cinema-title-line cinema-title-purple">FROM IMAGINATION</span></span>
      <span className="cinema-title-mask cinema-title-offset"><span className="cinema-title-line"><span className="cinema-title-purple">TO</span> <em>FORM</em><i>.</i></span></span>
     </h1>
     <p className="cinema-role">3D Character Artist <span aria-hidden="true">/</span> Digital Sculptor <span aria-hidden="true">/</span> Creature Design</p>
     <div className="cinema-actions">
      <a className="cinema-explore" href="#works">
       <span>Explore My Work</span>
       <svg viewBox="0 0 42 14" aria-hidden="true"><path d="M1 7h38M33 1l6 6-6 6"/></svg>
      </a>
     </div>
    </div>
   </div>

   <div className="cinema-caption" aria-hidden="true">
    <span className="cinema-caption-line"/>
    <span>KAIRO</span>
    <small>THE CURSED SWORDSMAN</small>
   </div>

   <div className="cinema-bottom">
    <span>CHARACTER &middot; CREATURE &middot; ILLUSTRATION</span>
    <a className="cinema-scroll-cue" href="#yaazhi-showcase" aria-label="Scroll to Yaazhi flagship realm">
     <span>SCROLL TO JOURNEY</span>
     <svg viewBox="0 0 12 30" aria-hidden="true"><path d="M6 1v26M1 22l5 5 5-5"/></svg>
    </a>
    <span>00 / PROLOGUE</span>
   </div>
  </div>
 </section>
}
