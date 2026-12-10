import {useEffect,useRef} from 'react'
import {PenTool,Clapperboard,Box,Palette,Camera} from 'lucide-react'
import './BeyondCanvasSkills.css'

const disciplines=[
 {title:'Graphic Design & Publishing',icon:PenTool,skills:[['Adobe Photoshop','Ps'],['Adobe Illustrator','Ai'],['Adobe InDesign','Id']]},
 {title:'Animation & Video Production',icon:Clapperboard,skills:[['Adobe Animate CC','An'],['Adobe Premiere Pro','Pr'],['Adobe After Effects','Ae']]},
 {title:'3D Modeling & Digital Sculpting',icon:Box,skills:[['Autodesk Maya','M'],['ZBrush','Z'],['Blender','Bl'],['Nomad Sculpt','N'],['Adobe Substance 3D Painter','Pt'],['Adobe Substance 3D Stager','Sg'],['Unreal Engine','UE']]},
 {title:'Traditional & Digital Art',icon:Palette,skills:[['Digital Drawing'],['Painting'],['Wall Painting']]},
 {title:'Filmmaking & Cinematography',icon:Camera,skills:[['Short Filmmaking'],['Cinematography'],['Camera Handling']]},
]

export default function BeyondCanvasSkills(){
 const root=useRef(null)
 useEffect(()=>{
  const element=root.current
  if(!element||!('IntersectionObserver' in window)||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const cards=[...element.querySelectorAll('.beyond-skill-reveal')]
  const observer=new IntersectionObserver(entries=>{
   entries.forEach(entry=>{
    if(entry.isIntersecting){entry.target.classList.add('is-visible');observer.unobserve(entry.target)}
   })
  },{threshold:0.1})
  element.classList.add('has-reveal')
  cards.forEach(card=>observer.observe(card))
  return()=>{observer.disconnect();element.classList.remove('has-reveal')}
 },[])
 return <div className="beyond-skills" ref={root} aria-label="Software skills and creative expertise">
  {disciplines.map(({title,icon:Icon,skills},index)=><div className="beyond-skill-reveal" key={title} style={{'--skill-delay':`${index*65}ms`,'--float-delay':`${index*-1.3}s`}}>
   <article className="beyond-skill-card" aria-labelledby={`beyond-skill-${index}`}>
    <div className="beyond-skill-heading"><Icon size={22} strokeWidth={1.3} aria-hidden="true"/><span className="beyond-skill-number" aria-hidden="true">0{index+1}</span></div>
    <h3 id={`beyond-skill-${index}`}>{title}</h3>
    <ul>{skills.map(([name,mark])=><li key={name}>
     {mark?<span className="beyond-software-mark" aria-hidden="true">{mark}</span>:<Icon className="beyond-art-icon" size={17} strokeWidth={1.4} aria-hidden="true"/>}
     <span>{name}</span>
    </li>)}</ul>
   </article>
  </div>)}
 </div>
}
