import ResumeLink from './ResumeLink.jsx'
import {useEffect,useRef} from 'react'
import {Box,Film,Layers,Mail,PenTool,Sparkles} from 'lucide-react'
import {assetUrl} from './assetUrl.js'
import './ContactSection.css'

const focusAreas=[
 'Character Design',
 'Creature Design',
 'Digital Sculpting',
]

const workflowTools=[
 'Nomad Sculpt',
 'Maya',
 'Substance Painter',
 'Unreal Engine',
 'Three.js',
]

const hobbies=[
 {label:'Character Sculpting',icon:Box},
 {label:'Creature Design',icon:Sparkles},
 {label:'Digital Drawing',icon:PenTool},
 {label:'Cinematic Presentation',icon:Film},
 {label:'Exploring 3D Workflows',icon:Layers},
]

export default function ContactSection(){
 const root=useRef(null)

 useEffect(()=>{
  const element=root.current
  if(!element||!('IntersectionObserver' in window)||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const observer=new IntersectionObserver(entries=>{
   if(entries.some(entry=>entry.isIntersecting)){
    element.classList.add('is-visible')
    observer.disconnect()
   }
  },{threshold:0.1})
  element.classList.add('has-reveal')
  observer.observe(element)
  return()=>{
   observer.disconnect()
   element.classList.remove('has-reveal')
  }
 },[])

 return <section id="contact" className="section contact contact-final" aria-labelledby="contact-title" ref={root}>
  <div className="contact-ambient" aria-hidden="true"/>
  <div className="contact-shell">
   <aside className="contact-portrait-col" aria-label="Portrait of Pradeep Rajan">
    <figure className="contact-portrait-frame">
     <div className="contact-portrait-glow" aria-hidden="true"/>
     <div className="contact-portrait-media">
      <img
       src={assetUrl('/artworks/pradeep-rajan-portrait.jpg')}
       alt="Portrait of Pradeep Rajan, 3D Artist and Digital Sculptor"
       width="683"
       height="1024"
       loading="lazy"
       decoding="async"
      />
      <div className="contact-portrait-vignette" aria-hidden="true"/>
     </div>
     <figcaption className="contact-portrait-caption">
      <ul className="contact-focus-list" aria-label="Primary focus areas">
       {focusAreas.map(area=><li key={area}>{area}</li>)}
      </ul>
     </figcaption>
    </figure>
   </aside>

   <div className="contact-content-col">
    <header className="contact-header-block">
     <small>05 // MEET THE ARTIST</small>
     <h2 id="contact-title" className="contact-headline">Hi, I'm Pradeep<span>.</span></h2>
     <p className="contact-subtitle">3D Character Artist &amp; Digital Sculptor</p>
    </header>

    <div className="contact-panels">
     <article className="contact-panel contact-about-panel" aria-labelledby="about-me-heading">
      <div className="contact-panel-head">
       <h3 id="about-me-heading" className="contact-panel-kicker">ABOUT ME</h3>
      </div>
      <p className="contact-about-copy">
       I'm Pradeep Rajan, a 3D artist and digital sculptor focused on character and creature design. I enjoy transforming ideas into expressive digital forms through sculpting, visual storytelling, and cinematic presentation. My workflow includes tools like Nomad Sculpt, Maya, Substance Painter, Unreal Engine, and Three.js, helping me shape both detailed models and immersive portfolio experiences.
      </p>
      <div className="contact-tools" aria-label="Core 3D tools and workflow">
       <span className="contact-sublabel">CORE WORKFLOW</span>
       <ul className="contact-tool-list">
        {workflowTools.map(tool=><li key={tool}>{tool}</li>)}
       </ul>
      </div>
     </article>

     <article className="contact-panel contact-hobbies-panel" aria-labelledby="hobbies-heading">
      <div className="contact-panel-head">
       <h3 id="hobbies-heading" className="contact-panel-kicker">HOBBIES &amp; INTERESTS</h3>
      </div>
      <ul className="contact-hobby-chips">
       {hobbies.map(({label,icon:Icon})=><li key={label} className="contact-hobby-chip">
        <Icon size={14} strokeWidth={1.6} aria-hidden="true"/>
        <span>{label}</span>
       </li>)}
      </ul>
     </article>

     <article className="contact-panel contact-touch-panel" aria-labelledby="get-in-touch-heading">
      <div className="contact-touch-row">
       <div>
        <h3 id="get-in-touch-heading" className="contact-touch-heading">Get in Touch</h3>
        <p className="contact-lead">
         <span className="contact-status-dot" aria-hidden="true"/>
         <span>Open to discussing creative projects and career opportunities in 3D art.</span>
        </p>
       </div>
       <a className="contact-email-link" href="mailto:pradeeprajan1008@gmail.com" aria-label="Email Pradeep Rajan at pradeeprajan1008@gmail.com">
        <Mail size={16} strokeWidth={1.6} aria-hidden="true"/>
        <span>pradeeprajan1008@gmail.com</span>
       </a>
       <ResumeLink/>
      </div>
     </article>
    </div>
   </div>
  </div>
 </section>
}
