import {useEffect,useRef,useState} from 'react'
import './DrawingGallery.css'
import {imageAttrs, GRID_SIZES} from './responsiveImage.js'
import {assetUrl} from './assetUrl.js'

export default function DrawingGallery({images}){
 const [selected,setSelected]=useState(null)
 const dialog=useRef(null)
 const trigger=useRef(null)
 useEffect(()=>{
  if(selected===null)return
  const modal=dialog.current
  const previous=document.body.style.overflow
  document.body.style.overflow='hidden'
  modal.showModal()
  return()=>{modal.close();document.body.style.overflow=previous;trigger.current?.focus()}
 },[selected])
 if(!images.length)return <p className="drawing-gallery-empty">Drawings will appear here once the collection is added.</p>
 return <>
  <div className="drawing-gallery" aria-label="Digital drawings collection">
   {images.map((image,index)=><figure key={image.src}>
    <button type="button" aria-label={'Enlarge '+image.title} onClick={event=>{trigger.current=event.currentTarget;setSelected(index)}}>
     <img src={assetUrl(image.src)} {...imageAttrs(image.src,GRID_SIZES)} alt={image.title} loading="lazy" decoding="async"/>
    </button>
    <figcaption>{image.title}</figcaption>
   </figure>)}
  </div>
  <dialog className="drawing-lightbox" ref={dialog} aria-label="Enlarged digital drawing" onClose={()=>setSelected(null)} onClick={event=>{if(event.target===event.currentTarget)setSelected(null)}}>
   <div className="drawing-lightbox-content">
    <button type="button" className="drawing-lightbox-close" onClick={()=>setSelected(null)} aria-label="Close enlarged drawing">CLOSE [ESC]</button>
    {selected!==null&&<><img src={assetUrl(images[selected].src)} alt={images[selected].title}/><p>{images[selected].title}</p></>}
   </div>
  </dialog>
 </>
}
