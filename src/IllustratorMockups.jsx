import ArtworkCollection from './PhotoshopCreations.jsx'
import artworks from './illustratorArtworks.js'

export default function IllustratorMockups({solo=false}){
 return <ArtworkCollection
  solo={solo}
  items={artworks}
  heading="Illustrator Creations & Mockups"
  subtitle="Brand Identity, Advertising & Visual Communication"
  sectionId="illustrator-mockups"
  software="Adobe Illustrator"
  kicker="FEATURED PROJECT // ZERON — Automotive Branding"
 />
}
