import {useEffect,useRef} from 'react'
import {Trophy,Check,ArrowUpRight} from 'lucide-react'
import './Achievements.css'

const stages=[['Level 1','Design Selected'],['Level 2','Design Selected'],['Level 3','Qualified']]

export default function Achievements(){
 const root=useRef(null)
 useEffect(()=>{
  const element=root.current
  if(!element||!('IntersectionObserver' in window)||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const observer=new IntersectionObserver(entries=>{
   if(entries.some(entry=>entry.isIntersecting)){
    element.classList.add('is-visible');observer.disconnect()
   }
  },{threshold:0.12})
  element.classList.add('has-reveal');observer.observe(element)
  return()=>{observer.disconnect();element.classList.remove('has-reveal')}
 },[])
 return <section className="section achievements" aria-labelledby="achievements-title" ref={root}>
  <div className="achievement-heading">
   <span className="achievement-kicker">CREATIVE MILESTONES</span>
   <h2 id="achievements-title">Achievements &amp; Recognition<span>.</span></h2>
  </div>
  <article className="achievement-card" aria-labelledby="giant-hunt-title">
   <div className="achievement-emblem" aria-hidden="true"><Trophy size={38} strokeWidth={1.25}/></div>
   <div className="achievement-content">
    <div className="achievement-meta"><span>CREATIVE COMPETITION</span><span>2026</span></div>
    <h3 id="giant-hunt-title">The Giant Hunt</h3>
    <p>Participated in The Giant Hunt creative competition, successfully clearing the first two selection rounds and qualifying for Level 3.</p>
    <ol className="achievement-timeline" aria-label="Competition progress">
     {stages.map(([level,status],index)=><li key={level} style={{'--stage-delay':`${250+index*160}ms`}}>
      <span className="achievement-marker" aria-hidden="true">{index<2?<Check size={14} strokeWidth={1.5}/>:<span className="achievement-qualified-dot"/>}</span>
      <span className="achievement-level">{level}</span>
      <strong>{status}</strong>
     </li>)}
    </ol>
    <a className="achievement-link" href="https://thegianthunt.com/index.aspx" target="_blank" rel="noopener noreferrer">Official competition website <ArrowUpRight size={16} aria-hidden="true"/><span className="achievement-sr-only"> (opens in a new tab)</span></a>
   </div>
  </article>
 </section>
}
