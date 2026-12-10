import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {assetUrl} from './assetUrl.js'
import gsap from 'gsap'
import {ScrollTrigger} from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

const GOLDEN_MOTES=[
 {left:'10%',top:'24%',size:4,delay:'0s',dur:'8.5s'},
 {left:'22%',top:'68%',size:3,delay:'-2.2s',dur:'10.2s'},
 {left:'38%',top:'18%',size:5,delay:'-4.1s',dur:'9.4s'},
 {left:'56%',top:'76%',size:3.5,delay:'-1.5s',dur:'11s'},
 {left:'72%',top:'28%',size:4.5,delay:'-5.3s',dur:'8.8s'},
 {left:'84%',top:'62%',size:3,delay:'-3.4s',dur:'10.6s'},
 {left:'91%',top:'20%',size:4,delay:'-6.2s',dur:'9.1s'},
 {left:'46%',top:'46%',size:2.5,delay:'-2.9s',dur:'11.8s'}
]

const SPORE_ORBS=[
 {left:'12%',top:'30%',size:6,delay:'-1.2s',dur:'9.5s'},
 {left:'28%',top:'74%',size:4,delay:'-3.6s',dur:'11.2s'},
 {left:'44%',top:'16%',size:5,delay:'-2.1s',dur:'8.7s'},
 {left:'66%',top:'82%',size:7,delay:'-4.8s',dur:'12.1s'},
 {left:'82%',top:'26%',size:4.5,delay:'-0.9s',dur:'10.4s'},
 {left:'90%',top:'64%',size:5.5,delay:'-5.6s',dur:'9.9s'}
]

const FIREFLIES=[
 {left:'14%',top:'22%',size:4,delay:'-0.7s',dur:'7.8s'},
 {left:'26%',top:'66%',size:5,delay:'-2.9s',dur:'9.2s'},
 {left:'48%',top:'78%',size:3.5,delay:'-4.4s',dur:'8.4s'},
 {left:'64%',top:'20%',size:4.5,delay:'-1.8s',dur:'10.1s'},
 {left:'78%',top:'58%',size:5,delay:'-5.1s',dur:'8.9s'},
 {left:'88%',top:'32%',size:3.5,delay:'-3.2s',dur:'9.6s'}
]

export default function FeaturedRealms({onOpenViewer}){
 const rootRef=useRef(null)
 const yaazhiRef=useRef(null)
 const creaturesRef=useRef(null)
 const [yaazhiActive,setYaazhiActive]=useState(false)
 const [creaturesActive,setCreaturesActive]=useState(false)

 useEffect(()=>{
  const targets=[
   {el:yaazhiRef.current,setter:setYaazhiActive},
   {el:creaturesRef.current,setter:setCreaturesActive}
  ]
  const observer=new IntersectionObserver((entries)=>{
   for(const entry of entries){
    const match=targets.find((t)=>t.el===entry.target)
    if(match)match.setter(entry.isIntersecting)
   }
  },{rootMargin:'120px'})
  for(const t of targets){
   if(t.el)observer.observe(t.el)
  }
  return()=>observer.disconnect()
 },[])

 useLayoutEffect(()=>{
  const root=rootRef.current
  if(!root)return

  const mm=gsap.matchMedia()
  const ctx=gsap.context(()=>{
   mm.add({
    reduceMotion:'(prefers-reduced-motion: reduce)',
    desktop:'(prefers-reduced-motion: no-preference) and (min-width: 769px)',
    mobile:'(prefers-reduced-motion: no-preference) and (max-width: 768px)'
   },(media)=>{
    const {reduceMotion,desktop}=media.conditions
    if(reduceMotion){
     gsap.set(root.querySelectorAll('.realm-reveal, .realm-art-frame, .creature-card'),{
      clearProps:'transform,opacity'
     })
     return
    }

    // Yaazhi Realm scroll-driven choreography
    if(yaazhiRef.current){
     gsap.fromTo('.yaazhi-temple-bg',{yPercent:-8,scale:1.06},{
      yPercent:10,
      scale:1,
      ease:'none',
      scrollTrigger:{
       trigger:yaazhiRef.current,
       start:'top bottom',
       end:'bottom top',
       scrub:true
      }
     })

     gsap.fromTo('.yaazhi-art-frame',{
      y:44,
      scale:0.94,
      rotate:desktop?-1.6:-0.6
     },{
      y:desktop?-28:-12,
      scale:1.02,
      rotate:desktop?0.8:0,
      ease:'none',
      scrollTrigger:{
       trigger:yaazhiRef.current,
       start:'top 88%',
       end:'bottom 15%',
       scrub:0.65
      }
     })

     gsap.from('.yaazhi-copy .realm-reveal',{
      y:28,
      opacity:0,
      duration:0.85,
      stagger:0.11,
      ease:'power3.out',
      scrollTrigger:{
       trigger:'.yaazhi-copy',
       start:'top 82%',
       once:true
      }
     })
    }

    // Creature Showcase scroll-driven parallax & reveals
    if(creaturesRef.current){
     gsap.fromTo('.creature-foliage-left',{x:-18,yPercent:8},{
      x:12,
      yPercent:-12,
      ease:'none',
      scrollTrigger:{
       trigger:creaturesRef.current,
       start:'top bottom',
       end:'bottom top',
       scrub:true
      }
     })

     gsap.fromTo('.creature-foliage-right',{x:18,yPercent:10},{
      x:-12,
      yPercent:-14,
      ease:'none',
      scrollTrigger:{
       trigger:creaturesRef.current,
       start:'top bottom',
       end:'bottom top',
       scrub:true
      }
     })

     gsap.from('.creatures-header .realm-reveal',{
      y:24,
      opacity:0,
      duration:0.8,
      stagger:0.1,
      ease:'power2.out',
      scrollTrigger:{
       trigger:'.creatures-header',
       start:'top 85%',
       once:true
      }
     })

     gsap.fromTo('.creature-spore',{
      y:desktop?42:22,
      scale:0.96
     },{
      y:desktop?-24:0,
      scale:1,
      ease:'none',
      scrollTrigger:{
       trigger:'.creatures-grid',
       start:'top 90%',
       end:'bottom 30%',
       scrub:0.6
      }
     })

     gsap.fromTo('.creature-totem',{
      y:desktop?72:28,
      scale:0.95
     },{
      y:desktop?-36:0,
      scale:1,
      ease:'none',
      scrollTrigger:{
       trigger:'.creatures-grid',
       start:'top 90%',
       end:'bottom 20%',
       scrub:0.6
      }
     })
    }
   })
  },root)

  const refreshId=requestAnimationFrame(()=>ScrollTrigger.refresh())
  return()=>{
   cancelAnimationFrame(refreshId)
   mm.revert()
   ctx.revert()
  }
 },[])

 const handleCardTilt=(event)=>{
  const card=event.currentTarget
  const rect=card.getBoundingClientRect()
  const nx=((event.clientX-rect.left)/Math.max(rect.width,1)-0.5)*2
  const ny=((event.clientY-rect.top)/Math.max(rect.height,1)-0.5)*2
  card.style.setProperty('--rx',`${(-ny*4.5).toFixed(2)}deg`)
  card.style.setProperty('--ry',`${(nx*5.5).toFixed(2)}deg`)
 }

 const resetCardTilt=(event)=>{
  const card=event.currentTarget
  card.style.setProperty('--rx','0deg')
  card.style.setProperty('--ry','0deg')
 }

 return <div className="realms-shell" ref={rootRef}>
  {/* ACT II: FLAGSHIP ARTWORK — YAAZHI */}
  <section id="yaazhi-showcase" className="realm-yaazhi" ref={yaazhiRef} data-active={yaazhiActive} aria-labelledby="yaazhi-heading">
   <div className="yaazhi-temple-bg" aria-hidden="true">
    <svg className="yaazhi-arch-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
     <defs>
      <radialGradient id="yaazhi-sun" cx="62%" cy="46%" r="54%">
       <stop offset="0%" stopColor="#e5b85c" stopOpacity=".28"/>
       <stop offset="55%" stopColor="#8c6223" stopOpacity=".1"/>
       <stop offset="100%" stopColor="#120e08" stopOpacity="0"/>
      </radialGradient>
     </defs>
     <rect width="1600" height="900" fill="url(#yaazhi-sun)"/>
     <path fill="#18120a" opacity=".75" d="M0 900V240C140 280 260 360 320 520V900ZM1600 900V200C1440 260 1320 380 1265 560V900Z"/>
     <path fill="#0f0c07" opacity=".88" d="M0 900V720C280 650 540 770 820 710C1120 645 1360 725 1600 660V900Z"/>
     <circle cx="990" cy="410" r="245" fill="none" stroke="#d8a948" strokeOpacity=".18" strokeWidth="1.2"/>
     <circle cx="990" cy="410" r="300" fill="none" stroke="#d8a948" strokeOpacity=".09" strokeWidth="1" strokeDasharray="6 10"/>
    </svg>
   </div>

   <div className="realm-particles" aria-hidden="true">
    {GOLDEN_MOTES.map((m,idx)=>(
     <span key={idx} className="realm-mote realm-mote-gold" style={{left:m.left,top:m.top,width:m.size,height:m.size,animationDelay:m.delay,animationDuration:m.dur}}/>
    ))}
   </div>

   <div className="realm-yaazhi-grid">
    <div className="yaazhi-copy">
     <p className="realm-kicker realm-reveal"><span aria-hidden="true"/>01 // FLAGSHIP SCULPTURE &middot; MYTHIC GUARDIAN</p>
     <h2 id="yaazhi-heading" className="realm-title realm-reveal">Yaazhi <em>&mdash; The Divine Guardian</em><span>.</span></h2>
     <p className="realm-desc realm-reveal">A digital sculpture inspired by the mythical guardian of South Indian architecture.</p>
     <div className="realm-meta-tags realm-reveal">
      <span>CREATURE ART</span>
      <span>ROYAL GOLD EDITION</span>
      <span>WORK IN PROGRESS</span>
     </div>
     <div className="realm-actions realm-reveal">
      <button type="button" className="realm-btn-primary" onClick={()=>onOpenViewer('yazhi')}>
       <span>Open Interactive 3D Viewer</span>
       <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 3 7v10l9 5 9-5V7l-9-5Zm0 0v10m9-5-9 5-9-5"/></svg>
      </button>
      <a className="realm-btn-ghost" href="#project/yazhi" data-project-id="yazhi">
       <span>View Project Details</span>
       <svg viewBox="0 0 28 12" aria-hidden="true"><path d="M1 6h24M20 1l5 5-5 5"/></svg>
      </a>
     </div>
    </div>

    <div className="yaazhi-stage">
     <div className="realm-art-frame yaazhi-art-frame" onPointerMove={handleCardTilt} onPointerLeave={resetCardTilt}>
      <div className="realm-art-aura yaazhi-aura" aria-hidden="true"/>
      <div className="realm-art-media yaazhi-media">
       <img src={assetUrl('/artworks/3d-covers/yazhi.webp')} alt="Yaazhi — The Divine Guardian digital sculpture" loading="lazy" decoding="async"/>
      </div>
      <div className="realm-art-bar">
       <span>ARCHIVE 01 / 12</span>
       <strong>YAAZHI &mdash; DIVINE GUARDIAN</strong>
      </div>
     </div>
    </div>
   </div>
  </section>

  {/* ACT III: FEATURED CREATURE SHOWCASE — SPORE KING & TOTEM WARDEN */}
  <section id="creature-showcase" className="realm-creatures" ref={creaturesRef} data-active={creaturesActive} aria-labelledby="creatures-heading">
   <div className="creature-foliage creature-foliage-left" aria-hidden="true">
    <svg viewBox="0 0 320 720" preserveAspectRatio="none">
     <path fill="#0a100c" d="M0 0C95 80 140 210 70 360C180 420 170 590 80 720H0Z"/>
     <path fill="#142117" opacity=".7" d="M0 120C80 190 110 310 45 450C125 515 110 640 35 720H0Z"/>
    </svg>
   </div>
   <div className="creature-foliage creature-foliage-right" aria-hidden="true">
    <svg viewBox="0 0 320 720" preserveAspectRatio="none">
     <path fill="#110c08" d="M320 0C220 90 190 240 250 380C160 460 185 610 265 720H320Z"/>
     <path fill="#20150d" opacity=".72" d="M320 140C245 215 210 330 270 465C205 535 225 650 285 720H320Z"/>
    </svg>
   </div>

   <div className="creatures-header">
    <p className="realm-kicker realm-reveal"><span aria-hidden="true"/>02 // CREATURE REALMS &middot; ORGANIC &amp; FOREST GUARDIANS</p>
    <h2 id="creatures-heading" className="realm-title realm-reveal">Bioluminescent Spores <em>&amp;</em> Ancient Totems<span>.</span></h2>
   </div>

   <div className="creatures-grid">
    {/* SPORE KING */}
    <article className="creature-card creature-spore" onPointerMove={handleCardTilt} onPointerLeave={resetCardTilt}>
     <div className="creature-env-glow spore-glow" aria-hidden="true"/>
     <div className="realm-particles" aria-hidden="true">
      {SPORE_ORBS.map((s,idx)=>(
       <span key={idx} className="realm-mote realm-mote-spore" style={{left:s.left,top:s.top,width:s.size,height:s.size,animationDelay:s.delay,animationDuration:s.dur}}/>
      ))}
     </div>
     <div className="creature-layout">
      <div className="creature-media-wrap">
       <img src={assetUrl('/artworks/3d-covers/spore-king.webp')} alt="Spore King 3D creature sculpture" loading="lazy" decoding="async"/>
      </div>
      <div className="creature-info">
       <span className="creature-index">02 // CREATURE DESIGN</span>
       <h3>Spore King</h3>
       <p>A digital creature sculpture exploring organic forms and anatomy.</p>
       <div className="creature-actions">
        <button type="button" className="creature-btn-3d" onClick={()=>onOpenViewer('spore-king')}>Open 3D Viewer</button>
        <a className="creature-btn-link" href="#project/spore-king" data-project-id="spore-king">View Project &rarr;</a>
       </div>
      </div>
     </div>
    </article>

    {/* TOTEM WARDEN */}
    <article className="creature-card creature-totem" onPointerMove={handleCardTilt} onPointerLeave={resetCardTilt}>
     <div className="creature-env-glow totem-glow" aria-hidden="true"/>
     <div className="realm-particles" aria-hidden="true">
      {FIREFLIES.map((f,idx)=>(
       <span key={idx} className="realm-mote realm-mote-firefly" style={{left:f.left,top:f.top,width:f.size,height:f.size,animationDelay:f.delay,animationDuration:f.dur}}/>
      ))}
     </div>
     <div className="creature-layout">
      <div className="creature-media-wrap">
       <img src={assetUrl('/artworks/3d-covers/totem-warden.webp')} alt="Totem Warden 3D creature sculpture" loading="lazy" decoding="async"/>
      </div>
      <div className="creature-info">
       <span className="creature-index">03 // CREATURE DESIGN</span>
       <h3>Totem Warden</h3>
       <p>Ancient forest sentinel sculpted with weathered bark silhouettes and warm amber hearth light.</p>
       <div className="creature-actions">
        <button type="button" className="creature-btn-3d" onClick={()=>onOpenViewer('totem-warden')}>Open 3D Viewer</button>
        <a className="creature-btn-link" href="#project/totem-warden" data-project-id="totem-warden">View Project &rarr;</a>
       </div>
      </div>
     </div>
    </article>
   </div>
  </section>
 </div>
}
