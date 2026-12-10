import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import gsap from 'gsap'
import {ScrollTrigger} from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

const WORLD_PARTICLES=[
 {left:'8%',top:'22%',size:6,kind:'petal',dur:'11s',delay:'-1.2s'},
 {left:'19%',top:'68%',size:4,kind:'ember',dur:'9.5s',delay:'-3.4s'},
 {left:'31%',top:'38%',size:7,kind:'petal',dur:'13s',delay:'-5.1s'},
 {left:'46%',top:'78%',size:3.5,kind:'ember',dur:'10.2s',delay:'-2.6s'},
 {left:'58%',top:'26%',size:6,kind:'petal',dur:'12.4s',delay:'-6.8s'},
 {left:'71%',top:'62%',size:4.5,kind:'ember',dur:'8.9s',delay:'-4.1s'},
 {left:'84%',top:'32%',size:7,kind:'petal',dur:'11.6s',delay:'-0.9s'},
 {left:'92%',top:'74%',size:4,kind:'ember',dur:'10.8s',delay:'-7.2s'},
 {left:'14%',top:'84%',size:5.5,kind:'petal',dur:'14s',delay:'-8.4s'},
 {left:'64%',top:'14%',size:4,kind:'ember',dur:'9.8s',delay:'-3.1s'}
]

export default function WorldAtmosphere(){
 const rootRef=useRef(null)
 const [docVisible,setDocVisible]=useState(()=>typeof document==='undefined'?true:!document.hidden)

 useEffect(()=>{
  const onVis=()=>setDocVisible(!document.hidden)
  document.addEventListener('visibilitychange',onVis)
  return()=>document.removeEventListener('visibilitychange',onVis)
 },[])

 useLayoutEffect(()=>{
  const root=rootRef.current
  if(!root)return

  const mm=gsap.matchMedia()
  const ctx=gsap.context(()=>{
   mm.add('(prefers-reduced-motion: no-preference)',()=>{
    const pageScroll={
     trigger:document.documentElement,
     start:'top top',
     end:'bottom bottom',
     scrub:0.65
    }

    gsap.to('.world-atmo-clouds',{yPercent:-18,ease:'none',scrollTrigger:pageScroll})
    gsap.to('.world-atmo-fog',{yPercent:-32,ease:'none',scrollTrigger:pageScroll})
    gsap.to('.world-atmo-ground-mist',{yPercent:-12,ease:'none',scrollTrigger:pageScroll})
    gsap.to('.world-atmo-embers',{yPercent:-48,ease:'none',scrollTrigger:pageScroll})

    // Reveal continuous page-wide mist & mood shifts smoothly as the hero transitions
    const heroEl=document.getElementById('home')
    if(heroEl){
     gsap.fromTo('.world-atmo-after-hero',{opacity:0},{
      opacity:1,
      ease:'none',
      scrollTrigger:{
       trigger:heroEl,
       start:'58% top',
       end:'bottom top',
       scrub:0.4
      }
     })
    }

    // Evolve mood accents smoothly across Yaazhi -> Creatures -> Works/About/Contact
    const yaazhiEl=document.getElementById('yaazhi-showcase')
    if(yaazhiEl){
     gsap.fromTo('.world-mood-gold',{opacity:0},{
      opacity:0.65,
      ease:'none',
      scrollTrigger:{trigger:yaazhiEl,start:'top 85%',end:'center center',scrub:0.5}
     })
    }

    const creaturesEl=document.getElementById('creature-showcase')
    if(creaturesEl){
     gsap.fromTo('.world-mood-forest',{opacity:0},{
      opacity:0.6,
      ease:'none',
      scrollTrigger:{trigger:creaturesEl,start:'top 85%',end:'center center',scrub:0.5}
     })
    }

    const worksEl=document.getElementById('works')
    if(worksEl){
     gsap.fromTo('.world-mood-crimson',{opacity:0},{
      opacity:0.75,
      ease:'none',
      scrollTrigger:{trigger:worksEl,start:'top 85%',end:'bottom bottom',scrub:0.5}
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

 return <div className="world-atmo" ref={rootRef} data-paused={!docVisible} aria-hidden="true">
  <div className="world-atmo-after-hero">
   <div className="world-mood world-mood-gold"/>
   <div className="world-mood world-mood-forest"/>
   <div className="world-mood world-mood-crimson"/>
   <div className="world-atmo-clouds"/>
   <div className="world-atmo-fog"/>
   <div className="world-atmo-ground-mist"/>
   <div className="world-atmo-embers">
    {WORLD_PARTICLES.map((p,idx)=>(
     <span
      key={idx}
      className={`world-particle world-particle-${p.kind}`}
      style={{left:p.left,top:p.top,width:p.size,height:p.kind==='petal'?p.size*0.58:p.size,animationDuration:p.dur,animationDelay:p.delay}}
     />
    ))}
   </div>
  </div>
 </div>
}
