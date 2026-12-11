import ResumeLink from './ResumeLink.jsx'
import {lazy,Suspense} from 'react'
import {Box} from 'lucide-react'
import usePortfolioNavigation from './usePortfolioNavigation.js'
import './App.css'
import PortfolioHeader from './PortfolioHeader.jsx'
import DeferredCollection from './DeferredCollection.jsx'
import useMobileRendering from './useMobileRendering.js'
import DrawingGallery from './DrawingGallery.jsx'
import ProjectRenderGallery from './ProjectRenderGallery.jsx'
import digitalDrawings from 'virtual:digital-drawings'
import CinematicHome from './CinematicHome.jsx'
const FeaturedRealms=lazy(()=>import('./FeaturedRealms.jsx'))
const WorksCollection=lazy(()=>import('./WorksCollection.jsx'))
const WorldAtmosphere=lazy(()=>import('./WorldAtmosphere.jsx'))
import BeyondCanvasSkills from './BeyondCanvasSkills.jsx'
import Achievements from './Achievements.jsx'
import ContactSection from './ContactSection.jsx'
import ModelPreviewNotice from './ModelPreviewNotice.jsx'
import {assetUrl} from './assetUrl.js'

const GuardianScene=lazy(()=>import('./ModelViewer.jsx'))

const projects=[
 {id:'yazhi',model:'/models/yazhi.glb',embeddedLights:true,title:'Yaazhi',subtitle:'The Divine Guardian',type:'3D',category:'Creature Art',status:'Work in progress',image:'3d-covers/yazhi.webp',coverFit:'contain',description:'A digital sculpture inspired by the mythical guardian of South Indian architecture.',renders:[{src:'/artworks/3d-covers/yazhi.webp',label:'Ornate Render'},{src:'/artworks/yazhi.jpg',label:'Clay Sculpt Render'}]},
 {id:'spore-king',model:'/models/image-creature.glb',title:'Spore King',type:'3D',category:'Creature Design',image:'3d-covers/spore-king.webp',coverFit:'contain',description:'A digital creature sculpture exploring organic forms and anatomy.',renders:[{src:'/artworks/3d-covers/spore-king.webp',label:'Full-Body Render'},{src:'/artworks/image-creature.jpg',label:'Close-Up Portrait'}]},
 {id:'totem-warden',model:'/models/collection/totem-warden.glb',title:'Totem Warden',type:'3D',category:'Creature Design',embeddedLights:true,image:'3d-covers/totem-warden.webp',coverFit:'contain'},
 {id:'deadpool',model:'/models/collection/deadpool.glb',title:'Deadpool',type:'3D',category:'Character Art',embeddedLights:true,image:'3d-covers/deadpool.webp',coverFit:'contain'},
 {id:'ronin',model:'/models/collection/ronin.glb',title:'Ronin',type:'3D',category:'Character Art',embeddedLights:true,image:'3d-covers/ronin.webp',coverFit:'contain'},
 {id:'doctor-doom',model:'/models/collection/doctor-doom.glb',title:'Doctor Doom',type:'3D',category:'Character Art',embeddedLights:true,image:'3d-covers/doctor-doom.webp',coverFit:'contain'},
 {id:'imaginary-model-1',model:'/models/collection/imaginary-model-1.glb',title:'Imaginary Model',type:'3D',category:'Creature Art',embeddedLights:false,image:'3d-covers/imaginary-model-1.webp',coverFit:'contain'},
 {id:'faceless-mourner',model:'/models/collection/faceless-mourner.glb',title:'The Faceless Mourner',type:'3D',category:'Creature Design',embeddedLights:true,image:'3d-covers/faceless-mourner.webp',coverFit:'contain'},
 {id:'black-panther',model:'/models/collection/black-panther.glb',title:'Black Panther',type:'3D',category:'Character Art',embeddedLights:true,image:'3d-covers/black-panther.webp',coverFit:'contain'},
 {id:'batman',model:'/models/collection/batman.glb',title:'Batman',type:'3D',category:'Character Art',embeddedLights:true,image:'3d-covers/batman.webp',coverFit:'contain'},
 {id:'spider-man',model:'/models/collection/spider-man.glb',title:'Spider-Man',type:'3D',category:'Character Art',embeddedLights:true,image:'3d-covers/spider-man.webp',coverFit:'contain'},
 {id:'toothless',model:'/models/collection/toothless.glb',title:'Toothless',type:'3D',category:'Creature Art',embeddedLights:true,image:'3d-covers/toothless.webp',coverFit:'contain'},
 {id:'digital-drawings',title:'Digital Drawings',subtitle:'Sketches, studies and illustrations',type:'2D',category:'Digital Art',description:'A collection of digital sketches, eye studies, character drawings and illustration experiments.',image:(digitalDrawings.find(image=>image.name==='scenary.jpg')||digitalDrawings[0])?.image,gallery:digitalDrawings}
]

const legacyProjects=[
 {id:'venom',title:'Venom',type:'3D',category:'Character Art',image:'venom.jpg'},
 {id:'horror',title:'Horror Collection',type:'3D',category:'Creature Design',image:'horror.jpg'},
 {id:'vehicle',title:'Vehicle Design',type:'3D',category:'Hard Surface',image:'vehicle.jpg'},
 {id:'drawing',title:'Drawing Studies',type:'2D',category:'Traditional Art',image:'drawing.jpg'},
 {id:'illustration',title:'Illustration Studies',type:'2D',category:'Digital Art',image:'illustration.jpg'}
]


function App(){
 const mobile=useMobileRendering()
 const {route,filter,viewer,setFilter,openViewer,openProjectViewer,closeViewer,handleNavigation,viewerTrigger}=usePortfolioNavigation()

 const selected=projects.find(p=>route==='#project/'+p.id||(p.id==='spore-king'&&route==='#project/image-creature'))||legacyProjects.find(p=>route==='#project/'+p.id)

 return <main onClick={handleNavigation}>
  <PortfolioHeader cinematic={!selected&&(route==='#home'||route==='#')} route={route}/>

  {selected?<section className="detail">
   <a className="back" href="#works">&larr; All projects</a>
   <small>{selected.category}</small>
   <h1>{selected.title}<span>.</span></h1>
   <h2>{selected.subtitle}</h2>
   <p>{selected.description||'Project breakdown and final renders will be added here.'}</p>
   {selected.status&&<small>{selected.status}</small>}
   {selected.gallery?<DrawingGallery key={selected.id} images={selected.gallery}/>:<ProjectRenderGallery key={selected.id} project={selected}/>}
   {selected.model&&<>
    <section className="detail-viewer-section" aria-labelledby="detail-viewer-heading">
     <div className="detail-viewer-copy">
      <small>REAL-TIME 3D INSPECTION</small>
      <h2 id="detail-viewer-heading">Interactive 3D Sculpture<span>.</span></h2>
      <p>Orbit, zoom, and inspect sculpted forms, materials, and lighting from every angle. Loads on demand.</p>
     </div>
     <button type="button" className="detail-viewer-btn" ref={viewerTrigger} onClick={viewer?closeViewer:openViewer}>
      <Box size={18} strokeWidth={1.7} aria-hidden="true"/>
      <span>{viewer?'Close 3D Viewer':'Interact with 3D Model'}</span>
     </button>
    </section>
    {viewer&&<div className="model-viewer" role="dialog" aria-modal="true" aria-label="3D model viewer"><button className="viewer-close" onClick={closeViewer}>CLOSE [ESC]</button><div className="viewer-title">{selected.title.toUpperCase()}</div><div className="viewer-guide">{mobile?'ONE FINGER TO ROTATE | PINCH TO ZOOM | TWO FINGERS TO PAN':'LEFT DRAG TO ROTATE | SCROLL TO ZOOM | RIGHT DRAG TO PAN'}</div>
      <ModelPreviewNotice modelId={selected.id}/>
     <Suspense fallback={<p>Loading 3D experience...</p>}>
      <GuardianScene key={selected.id} modelUrl={assetUrl(selected.model)} projectId={selected.id} coverUrl={assetUrl('/artworks/'+selected.image)} title={selected.title} embeddedLights={selected.embeddedLights}/>
     </Suspense>
    </div>}
   </>}
   {!selected.gallery&&<div className="breakdown">
    <h2>Project breakdown</h2>
    <p>Final renders, topology and sculpting process coming soon.</p>
   </div>}
  </section>:<>
   {!mobile&&<Suspense fallback={null}><WorldAtmosphere/></Suspense>}
   <CinematicHome/>
   <DeferredCollection id="yaazhi-showcase" title="Featured Realms"><FeaturedRealms onOpenViewer={openProjectViewer}/></DeferredCollection>
   <DeferredCollection id="works" title="Works"><WorksCollection projects={projects} filter={filter} setFilter={setFilter} onOpenViewer={openProjectViewer}/></DeferredCollection>

   <section id="about" className="section about">
    <small>02 / ARTIST PROFILE</small>
    <h2>Beyond the canvas<span>.</span></h2>
    <p>I am a digital artist exploring 3D sculpting, character design and 2D visual art. My focus is creating expressive forms and developing my skills for game art production.</p>
    <BeyondCanvasSkills/>
    <div className="resume">
     <h3>Resume</h3>
     <ResumeLink variant="primary"/>
    </div>
   </section>

   <Achievements/>

   <ContactSection/>
  </>}
  <footer>Pradeep Rajan <span>SCULPT &times; STROKE</span></footer>
 </main>
}

export default App
