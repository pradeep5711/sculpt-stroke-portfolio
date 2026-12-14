import ResumeLink from './ResumeLink.jsx'
import {useEffect,useState} from 'react'

const NAV_ITEMS=[
 {href:'#home',label:'Home'},
 {href:'#works',label:'Works'},
 {href:'#about',label:'About'},
 {href:'#contact',label:'Contact'}
]

export default function PortfolioHeader({cinematic,route}){
 const [open,setOpen]=useState(false)
 const [spied,setSpied]=useState(null)
 const projectPage=route.startsWith('#project/')
 const clicked=route==='#works'||projectPage?'#works':route==='#about'||route==='#contact'?route:'#home'
 const activeRoute=!projectPage&&spied?spied:clicked
 // Move the gold dash to whichever section is on screen while scrolling the home page.
 useEffect(()=>{
  setSpied(null)
  if(projectPage)return
  let frame=0
  const sections=[['#contact','contact'],['#about','about'],['#works','works'],['#home','home']]
  const update=()=>{
   frame=0
   const line=window.innerHeight*0.35
   const hit=sections.find(([,id])=>{const el=document.getElementById(id);return el&&el.getBoundingClientRect().top<=line})
   setSpied(hit?hit[0]:'#home')
  }
  const onScroll=()=>{if(!frame)frame=requestAnimationFrame(update)}
  window.addEventListener('scroll',onScroll,{passive:true})
  return()=>{window.removeEventListener('scroll',onScroll);cancelAnimationFrame(frame)}
 },[projectPage,route])
 useEffect(()=>setOpen(false),[route])
 useEffect(()=>{
  const close=e=>{if(e.key==='Escape')setOpen(false)}
  window.addEventListener('keydown',close)
  return()=>window.removeEventListener('keydown',close)
 },[])
 return <header className={cinematic?'navbar cinema-nav':'navbar'}>
  <a className="brand" href="#home">PR<span>.</span></a>
  <button className="mobile-nav-toggle" aria-expanded={open} aria-controls="portfolio-nav" onClick={()=>setOpen(v=>!v)}>{open?'Close':'Menu'}</button>
  <nav id="portfolio-nav" className={open?'mobile-open':''} onClick={e=>{if(e.target.closest('a'))setOpen(false)}}>
   {NAV_ITEMS.map(({href,label})=>{
    const active=activeRoute===href
    return <a key={href} href={href} className={active?'active':undefined} aria-current={active?'location':undefined}>{label}</a>
   })}
   <ResumeLink variant="nav" open>Resume</ResumeLink>
  </nav>
  <a className="nav-contact" href="#contact">GET IN TOUCH</a>
 </header>
}
