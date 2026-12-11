import useMobileRendering from './useMobileRendering.js'
import {diagnosticTarget,useTargetViewerDiagnostics,TargetViewerDiagnosticsPanel,DiagnosticPlainLighting,DiagnosticsSceneProbe} from './TargetViewerDiagnostics.jsx'
import {Suspense,useMemo,useRef,useLayoutEffect,useEffect,useState,lazy,useCallback,use} from 'react'
import {Canvas,useThree} from '@react-three/fiber'
import {OrbitControls,Html,ContactShadows} from '@react-three/drei'
import * as THREE from 'three'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
import {RectAreaLightUniformsLib} from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js'
import {getLightingProfile,resolveLightingProfileId} from './modelLightingProfiles.js'
import {createInitialLights,shadowMapSizes} from './lightingProfileSchema.js'
import ManualMaterialOverrides from './ManualMaterialOverrides.jsx'
import EmissiveOverrides from './EmissiveOverrides.jsx'
import BloomEffects from './BloomEffects.jsx'
import {correctDeadpoolDuplicateSurfaces} from './deadpoolSurfaceCorrection.js'
import {loadDeadpoolLayerPaint,restoreDeadpoolLayerPaint} from './deadpoolLayerPaint.js'
import DeadpoolDepthPrecision from './DeadpoolDepthPrecision.jsx'
import {applyRoninEyeSocketAO,enhanceRoninProfile} from './roninEyeEnhancement.js'
import {loadBlackPantherLayerPaint,restoreBlackPantherLayerPaint,applyBlackPantherSuitMaterials} from './blackPantherCorrection.js'
import {restoreSpiderManMorphNormals} from './spiderManCorrection.js'
import useProgressiveModel from './useProgressiveModel.js'
import ViewerStatusOverlay,{ViewerErrorBoundary} from './ViewerStatusOverlay.jsx'

const LightingStudio=import.meta.env.DEV?lazy(()=>import('./dev/LightingStudio.jsx')):null
const LightGizmos=import.meta.env.DEV?lazy(()=>import('./dev/LightGizmos.jsx')):null
const DeadpoolDiagnostics=import.meta.env.DEV?lazy(()=>import('./dev/DeadpoolDiagnostics.jsx')):null
const DeadpoolDiagnosticController=import.meta.env.DEV?lazy(()=>import('./dev/DeadpoolDiagnosticController.jsx')):null
const ModelPilotComparison=import.meta.env.DEV?lazy(()=>import('./dev/ModelPilotComparison.jsx')):null
const viewerMouseButtons={LEFT:THREE.MOUSE.ROTATE,MIDDLE:THREE.MOUSE.DOLLY,RIGHT:THREE.MOUSE.PAN}
const viewerTouches={ONE:THREE.TOUCH.ROTATE,TWO:THREE.TOUCH.DOLLY_PAN}
const toneMappings={aces:THREE.ACESFilmicToneMapping,neutral:THREE.NeutralToneMapping,agx:THREE.AgXToneMapping,linear:THREE.LinearToneMapping,reinhard:THREE.ReinhardToneMapping,cineon:THREE.CineonToneMapping,none:THREE.NoToneMapping}

// Verified Yaazhi body/leg/head/mane/tail/horn anatomy nodes whose Nomad COLOR_1 carries G=53/255 (~0.21)
// despite mesh.extras.nomad.metalness=0. Ornaments, tusks and eyes are excluded.
const YAAZHI_MATTE_ANATOMY=new Set([
 'Box 1','Mesh','Sphere 9','Sphere 20','Sphere 21','Sphere 39','Sphere 40',
 'front leg','front leg 1','back leg','back leg 1',
 'paw front right','paw front right 1','paw front right 2','paw front left',
 'ear','ear 2',
 'Tube','Tube 4','Tube 6','Tube 7','Tube 9','Tube 10','Tube 11','Tube 13','Tube 14','Tube 15',
 'Tube 16','Tube 17','Tube 19','Tube 20','Tube 21','Tube 22','Tube 23','Tube 24','Tube 25',
])

function cloneBufferGeometry(source){
 const geometry=new THREE.BufferGeometry()
 for(const [name,attribute] of Object.entries(source.attributes))geometry.setAttribute(name,attribute)
 geometry.setIndex(source.index)
 geometry.groups=source.groups.map(group=>({...group}))
 geometry.drawRange={...source.drawRange}
 geometry.morphAttributes={...source.morphAttributes}
 geometry.morphTargetsRelative=source.morphTargetsRelative
 geometry.boundingBox=source.boundingBox?.clone()||null
 geometry.boundingSphere=source.boundingSphere?.clone()||null
 return geometry
}

function hasInvertedNormals(geometry){
 const position=geometry.getAttribute('position'),normal=geometry.getAttribute('normal')
 if(!position||!normal)return false
 const index=geometry.getIndex()
 const triangles=index?Math.floor(index.count/3):Math.floor(position.count/3)
 if(triangles<1)return false
 const step=Math.max(1,Math.floor(triangles/512))
 const p0=new THREE.Vector3(),p1=new THREE.Vector3(),p2=new THREE.Vector3()
 const e1=new THREE.Vector3(),e2=new THREE.Vector3(),face=new THREE.Vector3()
 const n=new THREE.Vector3(),nSample=new THREE.Vector3()
 let dotSum=0,samples=0
 for(let t=0;t<triangles;t+=step){
  const i0=index?index.getX(t*3):t*3,i1=index?index.getX(t*3+1):t*3+1,i2=index?index.getX(t*3+2):t*3+2
  p0.fromBufferAttribute(position,i0);p1.fromBufferAttribute(position,i1);p2.fromBufferAttribute(position,i2)
  e1.subVectors(p1,p0);e2.subVectors(p2,p0);face.crossVectors(e1,e2)
  const area=face.length()
  if(area<=1e-12)continue
  n.fromBufferAttribute(normal,i0)
  n.add(nSample.fromBufferAttribute(normal,i1))
  n.add(nSample.fromBufferAttribute(normal,i2))
  if(n.lengthSq()<=1e-12)continue
  dotSum+=face.dot(n.normalize())/area
  samples++
 }
 return samples>0&&dotSum/samples<-0.1
}

function negateNormalAttribute(normal){
 const flipped=new THREE.Float32BufferAttribute(new Float32Array(normal.count*3),3)
 for(let i=0;i<normal.count;i++)flipped.setXYZ(i,-normal.getX(i),-normal.getY(i),-normal.getZ(i))
 return flipped
}

// Only verified Nomad exports opt into this nonstandard paint convention.
function restoreNomadPaint(object,rootSettings,meshSettings,matteBodyNodes=new Set(),fixFlippedNormals=false){
 const settingsFor=child=>meshSettings.get(child)||child.userData.nomad||{}
 const owned=new Set(),geometries=new Set(),smoothGeometries=new Set(),normalCache=new Map(),flippedCache=new Map()
 object.traverseVisible(child=>{
  if(!child.isMesh)return
  const source=child.geometry,existingNormal=source.getAttribute('normal')
  if(existingNormal){
   // Mirrored Nomad meshes with flip_culling=true export outward triangle winding
   // paired with inward vertex normals, inverting DoubleSide lighting and Fresnel.
   if(fixFlippedNormals&&settingsFor(child).flip_culling===true&&hasInvertedNormals(source)){
    let geometry=flippedCache.get(source)
    if(!geometry){
     geometry=cloneBufferGeometry(source)
     geometry.setAttribute('normal',negateNormalAttribute(existingNormal))
     flippedCache.set(source,geometry);geometries.add(geometry)
    }
    child.geometry=geometry
   }
   return
  }
  const local=settingsFor(child).smooth_shading
  const smooth=local===true||local===1||((local===undefined||local===-1)&&rootSettings.smooth_shading===true)
  if(!smooth)return
  let geometry=normalCache.get(source)
  if(!geometry){
   // Only missing normals are generated, following the author's smooth-shading
   // metadata. Reuse position/color/UV/index arrays; never weld or alter geometry.
   geometry=cloneBufferGeometry(source)
   geometry.computeVertexNormals()
   // Exported morph positions need matching normals, not only base-pose normals.
   // Keep existing morph normals and all original attribute arrays untouched.
   if(source.morphAttributes.position?.length&&!source.morphAttributes.normal?.length){
    const base=source.getAttribute('position'),baseNormal=geometry.getAttribute('normal')
    geometry.morphAttributes.normal=source.morphAttributes.position.map(target=>{
     const position=new THREE.Float32BufferAttribute(new Float32Array(base.count*3),3)
     const vertex=new THREE.Vector3(),offset=new THREE.Vector3()
     for(let i=0;i<base.count;i++){
      vertex.fromBufferAttribute(target,i)
      if(source.morphTargetsRelative)vertex.add(offset.fromBufferAttribute(base,i))
      position.setXYZ(i,vertex.x,vertex.y,vertex.z)
     }
     const scratch=new THREE.BufferGeometry()
     scratch.setIndex(source.index);scratch.setAttribute('position',position)
     scratch.computeVertexNormals()
     const normal=scratch.getAttribute('normal')
     if(source.morphTargetsRelative)for(let i=0;i<normal.count;i++){
      normal.setXYZ(i,normal.getX(i)-baseNormal.getX(i),normal.getY(i)-baseNormal.getY(i),normal.getZ(i)-baseNormal.getZ(i))
     }
     return normal
    })
   }
   normalCache.set(source,geometry);geometries.add(geometry);smoothGeometries.add(geometry)
  }
  child.geometry=geometry
 })
 object.traverseVisible(child=>{
  const attribute=child.geometry?.getAttribute('color_1')
  if(!child.isMesh)return
  const painted=attribute?.itemSize===4&&attribute.normalized&&
   (attribute.array instanceof Uint8Array||attribute.array instanceof Uint16Array)
  const generatedNormals=smoothGeometries.has(child.geometry)
  if(!painted&&!generatedNormals)return
  const paint=settingsFor(child)
  // Yaazhi body/legs have uniform G=53/255 metallic paint, but mesh metalness=0.
  // Restore nonmetallic intent only for verified anatomy; retain roughness/color.
  const matteBody=matteBodyNodes.has(child)&&paint.metalness===0
  const restore=source=>{
   if(!source.isMeshStandardMaterial)return source
   const material=source.clone()
   if(generatedNormals)material.flatShading=false
   owned.add(material)
   if(!painted)return material
   const compile=source.onBeforeCompile
   material.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer)
    shader.uniforms.nomadRoughnessScale={value:paint.factorRoughness??1}
    shader.uniforms.nomadMetalnessScale={value:matteBody?0:(paint.factorMetalness??1)}
    shader.vertexShader='attribute vec4 color_1;\nvarying vec2 vNomadPaint;\n'+shader.vertexShader
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvNomadPaint = color_1.rg;')
    shader.fragmentShader='varying vec2 vNomadPaint;\nuniform float nomadRoughnessScale;\nuniform float nomadMetalnessScale;\n'+shader.fragmentShader
    // Replace only the fallback factors; keep the standard texture-map sampling.
    shader.fragmentShader=shader.fragmentShader
     .replace('#include <roughnessmap_fragment>',THREE.ShaderChunk.roughnessmap_fragment.replace('float roughnessFactor = roughness;','float roughnessFactor = clamp(vNomadPaint.r * nomadRoughnessScale, 0.0, 1.0);'))
     .replace('#include <metalnessmap_fragment>',THREE.ShaderChunk.metalnessmap_fragment.replace('float metalnessFactor = metalness;','float metalnessFactor = clamp(vNomadPaint.g * nomadMetalnessScale, 0.0, 1.0);'))
   }
   material.customProgramCacheKey=()=>source.customProgramCacheKey()+'|nomad-paint-v2'
   return material
  }
  child.material=Array.isArray(child.material)?child.material.map(restore):restore(child.material)
 })
 return {materials:owned,geometries}
}

function StudioEnvironment({profile}){
 const {gl,scene}=useThree()
 useLayoutEffect(()=>{
  const room=new RoomEnvironment(),generator=new THREE.PMREMGenerator(gl)
  const target=generator.fromScene(room,profile.environmentBlur??0.04)
  RectAreaLightUniformsLib.init()
  const previous=scene.environment
  scene.environment=target.texture
  room.dispose();generator.dispose()
  return()=>{scene.environment=previous;target.dispose()}
 },[gl,scene,profile.environmentBlur])
 useLayoutEffect(()=>{
  const intensity=scene.environmentIntensity,exposure=gl.toneMappingExposure,mapping=gl.toneMapping
  const shadowEnabled=gl.shadowMap.enabled,shadowType=gl.shadowMap.type
  scene.environmentIntensity=profile.environment
  gl.toneMapping=toneMappings[profile.toneMapping]??THREE.ACESFilmicToneMapping
  gl.toneMappingExposure=profile.exposure
  gl.shadowMap.enabled=Boolean(profile.shadow?.enabled)
  gl.shadowMap.type=THREE.PCFSoftShadowMap
  return()=>{
   scene.environmentIntensity=intensity
   gl.toneMappingExposure=exposure
   gl.toneMapping=mapping
   gl.shadowMap.enabled=shadowEnabled
   gl.shadowMap.type=shadowType
  }
 },[gl,scene,profile.environment,profile.exposure,profile.toneMapping,profile.shadow?.enabled])
 return null
}

function DynamicLight({light,shadow}){
 const lightRef=useRef(null)
 const targetObj=useMemo(()=>new THREE.Object3D(),[])
 const shadowEnabled=Boolean(shadow?.enabled&&light.castShadow)
 const mapSize=shadowMapSizes[shadow?.quality]||1024
 const bias=shadow?.bias??-0.0005
 const normalBias=shadow?.normalBias??0.02
 const softness=shadow?.softness??2
 const shadowIntensity=shadow?.intensity??1
 const target=light.target||[0,0,0]
 const [tx,ty,tz]=target
 const [px,py,pz]=light.position

 useLayoutEffect(()=>{
  targetObj.position.set(tx,ty,tz)
  targetObj.updateMatrixWorld(true)
  const instance=lightRef.current
  if(!instance)return
  if(!shadowEnabled){
   instance.castShadow=false
   return
  }
  instance.castShadow=true
  const s=instance.shadow
  if(s.mapSize.x!==mapSize||s.mapSize.y!==mapSize){
   s.mapSize.set(mapSize,mapSize)
   if(s.map){s.map.dispose();s.map=null}
  }
  s.bias=bias
  s.normalBias=normalBias
  s.radius=softness
  // oxlint-disable-next-line react/immutability -- LightShadow.intensity is imperative Three.js state.
  s.intensity=shadowIntensity
  const dist=Math.hypot(px-tx,py-ty,pz-tz)
  if(light.type==='directional'){
   s.camera.left=-3.8;s.camera.right=3.8;s.camera.top=3.8;s.camera.bottom=-3.8
   s.camera.near=Math.max(0.1,dist-5);s.camera.far=dist+6
   s.camera.updateProjectionMatrix()
  }else if(light.type==='spot'){
   s.camera.near=0.2;s.camera.far=Math.max(12,dist+6)
   s.camera.updateProjectionMatrix()
  }else{
   s.camera.near=0.2;s.camera.far=light.distance>0?light.distance:35
   s.camera.updateProjectionMatrix()
  }
  s.needsUpdate=true
 },[targetObj,light.type,px,py,pz,tx,ty,tz,light.distance,light.angle,shadowEnabled,mapSize,bias,normalBias,softness,shadowIntensity])

 if(!light.enabled)return null
 if(light.type==='point'){
  return <pointLight ref={lightRef} color={light.color} intensity={light.intensity} position={light.position} distance={light.distance??0} decay={light.decay??2} castShadow={shadowEnabled}/>
 }
 if(light.type==='spot'){
  return <group>
   <primitive object={targetObj} position={target}/>
   <spotLight ref={lightRef} color={light.color} intensity={light.intensity} position={light.position} target={targetObj} angle={light.angle??0.6} penumbra={light.penumbra??0.4} distance={light.distance??0} decay={light.decay??2} castShadow={shadowEnabled}/>
  </group>
 }
 return <group>
  <primitive object={targetObj} position={target}/>
  <directionalLight ref={lightRef} color={light.color} intensity={light.intensity} position={light.position} target={targetObj} castShadow={shadowEnabled}/>
 </group>
}

function CinematicLights({profile}){
 // Saved shadow presets may predate dynamic lights; materialize the initial rig
 // at runtime so per-light shadows survive removal of the temporary editor.
 const dynamicLights=Array.isArray(profile.lights)?profile.lights:(profile.shadow?.enabled?createInitialLights(profile):null)
 if(dynamicLights){
  return <>
   <hemisphereLight args={['#ffffff','#343434',profile.ambient]}/>
   {dynamicLights.map(light=><DynamicLight key={light.id} light={light} shadow={profile.shadow}/>)}
  </>
 }
 return <group rotation={[0,THREE.MathUtils.degToRad(profile.rotation??0),0]}>
  <hemisphereLight args={['#ffffff','#343434',profile.ambient]}/>
  <rectAreaLight color={profile.keyColor} intensity={profile.key} width={5} height={6} position={profile.keyPosition} onUpdate={light=>light.lookAt(0,0,0)}/>
  <rectAreaLight color={profile.fillColor} intensity={profile.fill} width={5} height={5} position={profile.fillPosition} onUpdate={light=>light.lookAt(0,0,0)}/>
  <rectAreaLight color={profile.rimColor} intensity={profile.rim} width={3} height={5} position={profile.rimPosition} onUpdate={light=>light.lookAt(0,0,0)}/>
  {profile.accents.map(([color,intensity],index)=><directionalLight key={color} color={color} intensity={intensity*(profile.accentScale??1)} position={index?[5,2,-4]:[-4,3,-5]}/>)}
 </group>
}

function visibleBounds(object){
 object.updateMatrixWorld(true)
 const box=new THREE.Box3(),local=new THREE.Box3()
 function visit(node){
  if(!node.visible)return
  if(node.isMesh){
   if(node.isSkinnedMesh){node.computeBoundingBox();local.copy(node.boundingBox)}
   else{if(!node.geometry.boundingBox)node.geometry.computeBoundingBox();local.copy(node.geometry.boundingBox)}
   box.union(local.applyMatrix4(node.matrixWorld))
  }
  node.children.forEach(visit)
 }
 visit(object)
 return box
}

function Model({controls,pendingCameraRef,scene,nomadPaint=false,parser,profile,profileId,deadpoolPaint,blackPantherPaint,diagnosticMode='nomad',isolatedMeshId=null,onDiagnosticMeshes,onModelMeshes,debugPlain=false,onDiagnostic}){
 const {camera,size}=useThree()
 const {model,materials,geometries,orbitTarget,diagnosticEntries,modelMeshes}=useMemo(()=>{
  const object=scene.clone(true)
  // Directional/spot targets must point to cloned descendants, not detached copies.
  const originals=[],copies=[]
  scene.traverse(node=>originals.push(node));object.traverse(node=>copies.push(node))
  const clones=new Map(originals.map((node,index)=>[node,copies[index]]))
  for(const original of originals)if(original.isLight&&original.target&&clones.has(original.target))clones.get(original).target=clones.get(original.target)
  // Nomad exports author-hidden work meshes as nodes with extras.nomad.visible=false.
  // Respect only this explicit flag; never infer helper status from names/shapes.
  // Yaazhi group " bell 57" has visible=false while its front-leg ornaments (" bell 108", " bell 6") have visible=true.
  const meshSettings=new Map(),bodyNodes=new Set(),matteBodyNodes=new Set(),cloneNodeMeta=new Map(),preNomad=new Map(),usedMeshKeys=new Set()
  let fallbackMeshCounter=0
  for(const original of originals){
   const clone=clones.get(original)
   let nodeIndex=null,nodeName=''
   if(nomadPaint){
    const association=parser.associations.get(original)
    nodeIndex=association?.nodes
    const nodeData=parser.json.nodes?.[nodeIndex]
    nodeName=nodeData?.name?.trim()||''
    if(import.meta.env.DEV&&profileId==='deadpool'&&clone.isMesh){
     cloneNodeMeta.set(clone,{nodeIndex,name:nodeName})
     preNomad.set(clone,{material:clone.material,geometry:clone.geometry})
    }
    if(profileId==='yazhi'){
     if(nodeName==='Box 1')bodyNodes.add(clone)
     if(original.isMesh&&YAAZHI_MATTE_ANATOMY.has(nodeName))matteBodyNodes.add(clone)
    }
    if(original.isMesh){
     const meshIndex=association?.meshes??nodeData?.mesh
     const settings=parser.json.meshes?.[meshIndex]?.extras?.nomad
     if(settings)meshSettings.set(clone,settings)
    }
    if(nodeData?.extras?.nomad?.visible===false&&(profileId!=='yazhi'||original.isMesh))clone.visible=false
   }
   if(clone.isMesh){
    fallbackMeshCounter++
    const baseName=nodeName||clone.name?.trim()||`Mesh ${fallbackMeshCounter}`
    let key=nodeIndex!=null?`node-${nodeIndex}`:`mesh-${fallbackMeshCounter}-${baseName}`
    if(usedMeshKeys.has(key))key=`${key}-${fallbackMeshCounter}`
    usedMeshKeys.add(key)
    clone.userData.lightingMeshKey=key
    clone.userData.lightingMeshLabel=baseName
   }
   // One cinematic rig only. Embedded light data in the original stays intact.
   if(clone.isLight)clone.visible=false
  }
  if(profileId==='deadpool'&&parser)correctDeadpoolDuplicateSurfaces(object,clones,parser)
  const layerPaint=profileId==='deadpool'&&deadpoolPaint?restoreDeadpoolLayerPaint(object,clones,parser,deadpoolPaint,cloneBufferGeometry):null
  const pantherPaint=profileId==='black-panther'&&blackPantherPaint?restoreBlackPantherLayerPaint(object,clones,parser,blackPantherPaint,cloneBufferGeometry):null
  // Spider-Man's active Nomad layer displaces the mesh but exports zero normal
  // deltas; rebuild them from the evaluated surface before the paint shader runs.
  const spiderManFix=profileId==='spider-man'?restoreSpiderManMorphNormals(object,cloneBufferGeometry):null
  const {materials,geometries}=nomadPaint&&!debugPlain?restoreNomadPaint(object,parser.json.extras.nomad,meshSettings,matteBodyNodes,profileId==='yazhi'):{materials:new Set(),geometries:new Set()}
  layerPaint?.geometries.forEach(geometry=>geometries.add(geometry))
  pantherPaint?.geometries.forEach(geometry=>geometries.add(geometry))
  spiderManFix?.geometries.forEach(geometry=>geometries.add(geometry))
  if(profileId==='ronin'&&parser)applyRoninEyeSocketAO(object,clones,parser).forEach(material=>materials.add(material))
  if(profileId==='black-panther')applyBlackPantherSuitMaterials(object).forEach(material=>materials.add(material))
  const diagnosticEntries=[],modelMeshes=[]
  object.traverseVisible(node=>{
   if(!node.isMesh)return
   if(import.meta.env.DEV){
    modelMeshes.push({key:node.userData.lightingMeshKey,name:node.userData.lightingMeshLabel||node.name||'Mesh'})
   }
   if(import.meta.env.DEV&&profileId==='deadpool'){
    const pre=preNomad.get(node)
    if(!pre)return
    const meta=cloneNodeMeta.get(node)||{nodeIndex:-1,name:''}
    const index=meta.nodeIndex??-1
    const name=meta.name||`Mesh ${diagnosticEntries.length+1}`
    const sourceMaterial=Array.isArray(pre.material)?pre.material[0]:pre.material
    const position=pre.geometry.getAttribute('position')
    diagnosticEntries.push({
     id:`${index}:${diagnosticEntries.length}:${name}`,
     nodeIndex:index,
     name,
     mesh:node,
     originalMaterial:pre.material,
     originalGeometry:pre.geometry,
     nomadMaterial:node.material,
     nomadGeometry:node.geometry,
     hasColor0:Boolean(pre.geometry.getAttribute('color')),
     hasColor1:Boolean(pre.geometry.getAttribute('color_1')),
     hasNormals:Boolean(pre.geometry.getAttribute('normal')),
     vertexCount:position?.count||0,
     triangleCount:pre.geometry.index?Math.floor(pre.geometry.index.count/3):Math.floor((position?.count||0)/3),
     materialName:sourceMaterial?.name||'',
     materialType:sourceMaterial?.type||'',
     roughness:sourceMaterial?.roughness??null,
     metalness:sourceMaterial?.metalness??null,
     morphCount:node.morphTargetInfluences?.length||0,
    })
   }
  })
  const box=visibleBounds(object),dimensions=box.getSize(new THREE.Vector3())
  const longest=Math.max(dimensions.x,dimensions.y,dimensions.z)
  const scale=Number.isFinite(longest)&&longest>0?5/longest:1
  const center=box.isEmpty()?new THREE.Vector3():box.getCenter(new THREE.Vector3())
  const group=new THREE.Group();group.add(object);group.scale.setScalar(scale)
  group.position.copy(center).multiplyScalar(-scale);group.updateMatrixWorld(true)
  // Keep all visible anatomy in the framing bounds. Yaazhi's verified main
  // body is node "Box 1"; trunk/tail extremities must not define its orbit pivot.
  const bodyBounds=new THREE.Box3()
  if(profileId==='yazhi'&&parser)object.traverseVisible(node=>{
   if(bodyNodes.has(node))bodyBounds.union(visibleBounds(node))
  })
  const orbitTarget=bodyBounds.isEmpty()?visibleBounds(group).getCenter(new THREE.Vector3()):bodyBounds.getCenter(new THREE.Vector3())
  return {model:group,materials,geometries,orbitTarget,diagnosticEntries,modelMeshes}
 },[scene,nomadPaint,parser,profileId,deadpoolPaint,blackPantherPaint,debugPlain])
 useEffect(()=>{
  if(!import.meta.env.DEV||!onModelMeshes)return
  onModelMeshes(modelMeshes)
  return()=>onModelMeshes([])
 },[modelMeshes,onModelMeshes])
 useEffect(()=>{
  if(!import.meta.env.DEV||profileId!=='deadpool'||!onDiagnosticMeshes)return
  onDiagnosticMeshes(diagnosticEntries.map(({id,nodeIndex,name,hasColor0,hasColor1,hasNormals,vertexCount,triangleCount,materialName,materialType,roughness,metalness,morphCount})=>({id,nodeIndex,name,hasColor0,hasColor1,hasNormals,vertexCount,triangleCount,materialName,materialType,roughness,metalness,morphCount})))
  return()=>onDiagnosticMeshes([])
 },[diagnosticEntries,onDiagnosticMeshes,profileId])
 useLayoutEffect(()=>{
  const enabled=!debugPlain&&Boolean(profile.shadow?.enabled)
  model.traverse(node=>{
   if(node.isMesh){node.castShadow=enabled;node.receiveShadow=enabled}
  })
 },[model,profile.shadow?.enabled,debugPlain])
 useEffect(()=>()=>{materials.forEach(material=>material.dispose());geometries.forEach(geometry=>geometry.dispose())},[materials,geometries])
 useLayoutEffect(()=>{
  if(!size.width||!size.height)return
  const box=visibleBounds(model)
  if(box.isEmpty())return
  const target=orbitTarget.clone()
  // Radius about the chosen target includes every bounds corner, even when the
  // body's pivot differs from the complete trunk/tail envelope's center.
  let radius=0.01
  for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])radius=Math.max(radius,target.distanceTo(new THREE.Vector3(x,y,z)))
  const orbit=controls.current,damping=orbit?.enableDamping
  if(orbit){orbit.enableDamping=false;orbit.update()}
  // Fit a bounding sphere inside the limiting FOV, allowing headroom for all
  // eight bounds corners at any orbit angle and the fullscreen viewer overlays.
  const vfov=THREE.MathUtils.degToRad(camera.fov),hfov=2*Math.atan(Math.tan(vfov/2)*size.width/size.height)
  const distance=radius/Math.sin(Math.min(vfov,hfov)/2)*1.22
  camera.position.copy(target).addScaledVector(new THREE.Vector3(1,.35,1.4).normalize(),distance)
  camera.near=Math.max(radius*.01,.01)
  const maximum=Math.max(distance*4,radius*12)
  camera.far=maximum+radius*4;camera.updateProjectionMatrix()
  camera.lookAt(target)
  if(controls.current){
   controls.current.target.copy(target)
   controls.current.minDistance=Math.max(radius*.15,.1)
   controls.current.maxDistance=maximum
   controls.current.update();controls.current.saveState()
   if(pendingCameraRef?.current){
    const snapshot=pendingCameraRef.current
    pendingCameraRef.current=null
    camera.position.copy(snapshot.position)
    controls.current.target.copy(snapshot.target)
    controls.current.update()
   }
   controls.current.enableDamping=damping
  }

  if(onDiagnostic){
   model.updateMatrixWorld(true)
   camera.updateMatrixWorld(true)
   const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   let visible=0,inFrustum=0
   model.traverseVisible(node=>{if(node.isMesh){node.userData.viewerDiagnosticModel=true;visible++;if(frustum.intersectsObject(node))inFrustum++}})
   onDiagnostic('scene-attachment','attached',{attached:!!model.parent,visibleMeshes:visible,frustumIntersectingMeshes:inFrustum,scale:model.scale.toArray(),worldMatrix:model.matrixWorld.toArray(),plain:debugPlain})
   const center=box.getCenter(new THREE.Vector3()),direction=camera.getWorldDirection(new THREE.Vector3()),toCenter=center.clone().sub(camera.position).normalize()
   onDiagnostic('camera','framed',{position:camera.position.toArray(),target:target.toArray(),bounds:{min:box.min.toArray(),max:box.max.toArray()},near:camera.near,far:camera.far,fov:camera.fov,aspect:camera.aspect,distance:camera.position.distanceTo(target),facesBounds:direction.dot(toCenter)>0,direction:direction.toArray(),finite:camera.position.toArray().every(Number.isFinite)&&Number.isFinite(camera.near)&&Number.isFinite(camera.far)})
  }
 },[model,orbitTarget,camera,controls,pendingCameraRef,size.width,size.height,onDiagnostic,debugPlain])
 const modelBounds=useMemo(()=>visibleBounds(model),[model])
 const groundY=modelBounds.min.y-0.015
 const emissiveKey=useMemo(()=>JSON.stringify(profile.emissiveOverrides||{}),[profile.emissiveOverrides])
 return <>
  <primitive object={model}/>
  {import.meta.env.DEV&&profileId==='deadpool'&&DeadpoolDiagnosticController&&<Suspense fallback={null}><DeadpoolDiagnosticController entries={diagnosticEntries} mode={diagnosticMode} isolatedId={isolatedMeshId}/></Suspense>}
  {profileId==='deadpool'&&<DeadpoolDepthPrecision bounds={modelBounds}/>}
  {!debugPlain&&(profileId!=='deadpool'||diagnosticMode==='nomad')&&<EmissiveOverrides object={model} overrides={profile.emissiveOverrides}/>}
  {!debugPlain&&(profileId!=='deadpool'||diagnosticMode==='nomad')&&(profile.roughness!=null||profile.metalness!=null)&&<ManualMaterialOverrides key={`${isolatedMeshId??'all'}|${emissiveKey}`} object={model} roughness={profile.roughness} metalness={profile.metalness}/>}
  {!debugPlain&&profile.shadowIntensity>0&&<ContactShadows position={[0,groundY,0]} scale={12} opacity={profile.shadowIntensity} blur={2} far={10} frames={1} resolution={256}/>}
 </>
}

function LoadedAsset({asset,...props}){
 if(asset.type==='obj')return <Model {...props} scene={asset.scene}/>
 const {scene,parser}=asset
 const json=parser.json
 const deadpoolPaint=props.profileId==='deadpool'?use(loadDeadpoolLayerPaint(parser)):null
 const blackPantherPaint=props.profileId==='black-panther'?use(loadBlackPantherLayerPaint(parser)):null
 const nomadPaint=/^nomad\b/i.test(json.asset?.generator||'')&&!!json.extras?.nomad
 return <Model {...props} scene={scene} nomadPaint={nomadPaint} parser={parser} deadpoolPaint={deadpoolPaint} blackPantherPaint={blackPantherPaint}/>
}

export default function ModelViewer({modelUrl,projectId,coverUrl,title}){
 const mobile=useMobileRendering()
 const controls=useRef()
 const studioApiRef=useRef(null)
 const pendingCameraRef=useRef(null)
 const [canvasEl,setCanvasEl]=useState(null)
 const [retryToken,setRetryToken]=useState(0)
 const [runtimeError,setRuntimeError]=useState(null)
 const [effectsWarning,setEffectsWarning]=useState(null)
 const [effectsRetry,setEffectsRetry]=useState(0)
 const profileId=resolveLightingProfileId(projectId,modelUrl)
 const safeModel=diagnosticTarget(profileId)
 const [testFullEffects,setTestFullEffects]=useState(false)
 const safeEffects=safeModel&&!testFullEffects
 const diagnostics=useTargetViewerDiagnostics(profileId,safeEffects?'safe':'approved')
 const [pilotVariant,setPilotVariant]=useState('original')
 const pilotUrl=import.meta.env.DEV&&modelUrl.startsWith('/models/')?modelUrl.replace(/^\/models\//,'/__dev-pilots/'):null
 const activeModelUrl=import.meta.env.DEV&&pilotUrl&&pilotVariant==='optimized'?pilotUrl:modelUrl
 const loadState=useProgressiveModel(canvasEl&&!runtimeError?activeModelUrl:null,retryToken,diagnostics.record)
 const baseProfile=getLightingProfile(projectId,modelUrl)
 const originalProfile=useMemo(()=>profileId==='ronin'?enhanceRoninProfile(baseProfile):baseProfile,[profileId,baseProfile])
 const [draft,setDraft]=useState(null)
 const [diagState,setDiagState]=useState({url:modelUrl,mode:'nomad',isolatedId:null})
 const [diagnosticMeshes,setDiagnosticMeshes]=useState([])
 const [modelMeshes,setModelMeshes]=useState([])
 const [studioOpen,setStudioOpen]=useState(false)
 const [selectedLightId,setSelectedLightId]=useState(null)
 const [gizmoHandleMode,setGizmoHandleMode]=useState('position')
 const [showGizmos,setShowGizmos]=useState(true)
 const diagnosticMode=diagState.url===modelUrl?diagState.mode:'nomad'
 const isolatedMeshId=diagState.url===modelUrl?diagState.isolatedId:null
 const profile=draft?.id===profileId?draft.profile:originalProfile
 const handleEffectsFailure=useCallback(message=>{
  setEffectsWarning(message)
  setTestFullEffects(false)
 },[])
 const toggleFullEffects=()=>{setEffectsWarning(null);setEffectsRetry(value=>value+1);setTestFullEffects(value=>!value)}
 useEffect(()=>{
  if(safeEffects)diagnostics.record?.('post-processing','bypassed',{reason:'Model-specific compatibility rendering',savedProfileUnchanged:true,bloom:false,ssao:false,colorGrade:false,materials:'unchanged',lighting:'saved profile'})
 },[safeEffects,diagnostics.record])
 const onStudioChange=useCallback(next=>setDraft({id:profileId,profile:next}),[profileId])
 const gizmoLights=useMemo(()=>{
  if(!import.meta.env.DEV||!studioOpen)return null
  return profile.lights||createInitialLights(profile)
 },[studioOpen,profile])
 const handleRetry=useCallback(()=>{
  setRuntimeError(null)
  setCanvasEl(null)
  setRetryToken(token=>token+1)
 },[])
 const handlePilotVariantSelect=useCallback(nextVariant=>{
  if(nextVariant===pilotVariant)return
  const orbit=controls.current
  if(orbit?.object&&loadState.status==='ready'&&!runtimeError){
   pendingCameraRef.current={position:orbit.object.position.clone(),target:orbit.target.clone()}
  }else{
   pendingCameraRef.current=null
  }
  setRuntimeError(null)
  setPilotVariant(nextVariant)
 },[pilotVariant,loadState.status,runtimeError])
 useEffect(()=>{
  if(!canvasEl)return
  let recoveryTimer=null
  const onLost=event=>{
   event.preventDefault()
   // Context loss can be temporary. Retain the loaded asset while Three.js
   // restores its GPU resources; only offer fallback/retry after recovery fails.
   clearTimeout(recoveryTimer)
   recoveryTimer=setTimeout(()=>{
    setRuntimeError('The WebGL context did not recover within 15 seconds. Retry the viewer or view the original artwork.')
   },15000)
  }
  const onRestored=()=>{
   clearTimeout(recoveryTimer)
   recoveryTimer=null
  }
  canvasEl.addEventListener('webglcontextlost',onLost,false)
  canvasEl.addEventListener('webglcontextrestored',onRestored,false)
  return()=>{
   clearTimeout(recoveryTimer)
   canvasEl.removeEventListener('webglcontextlost',onLost,false)
   canvasEl.removeEventListener('webglcontextrestored',onRestored,false)
  }
 },[canvasEl])
 const resetView=()=>{
  const orbit=controls.current
  if(!orbit)return
  const damping=orbit.enableDamping
  orbit.enableDamping=false;orbit.update();orbit.reset();orbit.enableDamping=damping
  diagnostics.record?.('camera','reset',{position:orbit.object.position.toArray(),target:orbit.target.toArray(),near:orbit.object.near,far:orbit.object.far})
 }
 useEffect(()=>{if(runtimeError)diagnostics.record?.('viewer-error','failed',{message:runtimeError})},[runtimeError,diagnostics.record])
 const postProcessingActive=!safeEffects&&!diagnostics.plain&&(Boolean(profile.ssao?.enabled)||Boolean(profile.bloom?.enabled)||(profile.contrast??1)!==1||(profile.saturation??1)!==1)
 const modelReady=loadState.status==='ready'&&Boolean(loadState.asset)&&!runtimeError
 return <>
 <ViewerErrorBoundary key={`${modelUrl}:${retryToken}`} onError={setRuntimeError}>
  <Canvas onCreated={({gl})=>setCanvasEl(gl.domElement)} onContextMenu={event=>event.preventDefault()} camera={{position:[5,2,7],fov:40}} dpr={mobile?1:[1,1.5]} gl={{antialias:true,powerPreference:mobile?'low-power':'default'}}>
   <color attach="background" args={[profile.background]}/>
   {diagnostics.plain?<DiagnosticPlainLighting record={diagnostics.record}/>:<><StudioEnvironment profile={profile}/><CinematicLights profile={profile}/></>}
   <OrbitControls ref={controls} makeDefault mouseButtons={viewerMouseButtons} touches={viewerTouches} enableRotate enableZoom enablePan enableDamping dampingFactor={0.08} rotateSpeed={0.65} zoomSpeed={0.8} minDistance={0.1} maxDistance={100}/>
   {modelReady&&<Suspense fallback={null}>
    <LoadedAsset key={`${activeModelUrl}:${retryToken}`} asset={loadState.asset} controls={controls} pendingCameraRef={pendingCameraRef} modelUrl={activeModelUrl} profile={profile} profileId={profileId} diagnosticMode={diagnosticMode} isolatedMeshId={isolatedMeshId} onDiagnosticMeshes={profileId==='deadpool'?setDiagnosticMeshes:undefined} onModelMeshes={import.meta.env.DEV?setModelMeshes:undefined} debugPlain={diagnostics.plain} onDiagnostic={diagnostics.record}/>
   </Suspense>}
   {modelReady&&import.meta.env.DEV&&LightGizmos&&studioOpen&&<Suspense fallback={null}>
    <LightGizmos
     lights={gizmoLights}
     selectedId={selectedLightId}
     handleMode={gizmoHandleMode}
     visible={showGizmos}
     orbitControls={controls}
     onSelect={(id,handle)=>{setSelectedLightId(id);if(handle)setGizmoHandleMode(handle)}}
     onDragStart={()=>studioApiRef.current?.beginDrag()}
     onMove={(id,handle,coords)=>studioApiRef.current?.moveLight(id,handle,coords)}
    />
   </Suspense>}
   {modelReady&&postProcessingActive&&<BloomEffects onDiagnostic={diagnostics.record} key={effectsRetry} onFailure={safeModel?handleEffectsFailure:undefined} ssao={profile.ssao} bloom={profile.bloom} contrast={profile.contrast??1} saturation={profile.saturation??1}/>}
   {modelReady&&<Html fullscreen style={{pointerEvents:'none'}}>
    <button className="viewer-reset" style={{pointerEvents:'auto'}} onClick={resetView}>RESET VIEW</button>
   </Html>}
   {diagnostics.enabled&&<DiagnosticsSceneProbe key={diagnostics.plain?'plain':safeEffects?'safe':'approved'} record={diagnostics.record} ready={modelReady} shaderError={diagnostics.shaderError} plain={diagnostics.plain} profile={profile} postProcessingActive={postProcessingActive}/>}
  </Canvas>
 </ViewerErrorBoundary>
 {effectsWarning&&<aside className="viewer-effects-warning" role="status" aria-live="polite"><span>{effectsWarning}</span><button type="button" onClick={()=>setEffectsWarning(null)}>Dismiss</button></aside>}
 <TargetViewerDiagnosticsPanel safeEffects={safeEffects} onToggleFullEffects={toggleFullEffects} diagnostics={diagnostics} modelId={profileId} modelUrl={activeModelUrl} error={runtimeError||loadState.error}/>
 <ViewerStatusOverlay status={runtimeError?'error':loadState.status} percent={loadState.percent} loadedBytes={loadState.loadedBytes} totalBytes={loadState.totalBytes} error={runtimeError||loadState.error} onRetry={handleRetry} coverUrl={coverUrl} artworkTitle={title}/>
 {import.meta.env.DEV&&ModelPilotComparison&&pilotUrl&&<Suspense fallback={null}><ModelPilotComparison modelUrl={modelUrl} pilotUrl={pilotUrl} variant={pilotVariant} status={runtimeError?'error':loadState.status} onSelect={handlePilotVariantSelect}/></Suspense>}
 {modelReady&&import.meta.env.DEV&&DeadpoolDiagnostics&&profileId==='deadpool'&&<Suspense fallback={null}><DeadpoolDiagnostics key={modelUrl} meshes={diagnosticMeshes} mode={diagnosticMode} isolatedId={isolatedMeshId} onModeChange={mode=>setDiagState(prev=>({url:modelUrl,mode,isolatedId:prev.url===modelUrl?prev.isolatedId:null}))} onIsolateChange={isolatedId=>setDiagState(prev=>({url:modelUrl,mode:prev.url===modelUrl?prev.mode:'nomad',isolatedId}))}/></Suspense>}
 {modelReady&&import.meta.env.DEV&&LightingStudio&&profileId&&<Suspense fallback={null}><LightingStudio key={profileId} profileId={profileId} originalProfile={originalProfile} modelMeshes={modelMeshes} selectedLightId={selectedLightId} gizmoHandleMode={gizmoHandleMode} showGizmos={showGizmos} apiRef={studioApiRef} onSelectLight={setSelectedLightId} onGizmoHandleModeChange={setGizmoHandleMode} onShowGizmosChange={setShowGizmos} onOpenChange={setStudioOpen} onChange={onStudioChange}/></Suspense>}
 </>
}

