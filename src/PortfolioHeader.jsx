import ResumeLink from './ResumeLink.jsx'
import {useEffect,useState} from 'react'
export default function PortfolioHeader({cinematic,route}){
 const [open,setOpen]=useState(false)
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
   <a href="#home">Home</a><a href="#works">Works</a><a href="#about">About</a><a href="#contact">Contact</a>
   <ResumeLink variant="nav" open>Resume</ResumeLink>
  </nav>
  <a className="nav-contact" href="#contact">GET IN TOUCH</a>
 </header>
}
