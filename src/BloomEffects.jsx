import {useEffect,useLayoutEffect,useMemo,useRef} from 'react'
import {useFrame,useThree} from '@react-three/fiber'
import * as THREE from 'three'
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js'
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js'
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js'
import {SSAOPass} from 'three/examples/jsm/postprocessing/SSAOPass.js'

const BLACK=new THREE.Color(0x000000)
const SSAO_KERNELS={low:16,medium:32,high:64}
const DEFAULT_SSAO={enabled:false,intensity:0.75,radius:0.15,quality:'medium'}
const DEFAULT_BLOOM={enabled:false,intensity:0.6,threshold:0.85,radius:0.4,selective:false}

function materialEmits(material){
 if(!material)return false
 if(Array.isArray(material))return material.some(materialEmits)
 return (material.emissiveIntensity??0)>0&&Boolean(material.emissive)&&(material.emissive.r>0||material.emissive.g>0||material.emissive.b>0)
}

// A non-finite HDR sample must not spread through the blur mip chain or
// poison the additive blend. Finite values (including eye emission) are unchanged.
const FINITE_BLOOM_RGB=`
vec3 finiteBloomRGB(vec3 value){
 return vec3(
  isnan(value.r)||isinf(value.r)?0.0:value.r,
  isnan(value.g)||isinf(value.g)?0.0:value.g,
  isnan(value.b)||isinf(value.b)?0.0:value.b
 );
}
`
function createBloomPass(bloom){
 const pass=new UnrealBloomPass(new THREE.Vector2(256,256),bloom.intensity,bloom.radius,bloom.threshold)
 for(const material of [pass.materialHighPassFilter,pass.blendMaterial]){
  const sample='vec4 texel = texture2D( tDiffuse, vUv );'
  // Guard both the blur input and its additive output; never replace base color.
  material.fragmentShader=FINITE_BLOOM_RGB+material.fragmentShader.replace(sample,sample+'\ntexel.rgb = finiteBloomRGB(texel.rgb);')
 }
 return pass
}

function createRenderTarget(gl,width,height,inPlaceBloom=false){
 const dpr=gl.getPixelRatio()
 return new THREE.WebGLRenderTarget(Math.max(1,Math.floor(width*dpr)),Math.max(1,Math.floor(height*dpr)),{
  type:THREE.HalfFloatType,
  // UnrealBloomPass adds glow back into its input target. On ANGLE/D3D11,
  // blending into a multisampled half-float target can erase the resolved frame.
  samples:!inPlaceBloom&&gl.capabilities.isWebGL2?4:0,
 })
}

function createSsaoPass(scene,camera,ssao,created){
 const pass=new SSAOPass(scene,camera,512,512,SSAO_KERNELS[ssao.quality]||SSAO_KERNELS.medium)
 pass.kernelRadius=ssao.radius
 pass.minDistance=0.001
 pass.maxDistance=Math.max(0.05,ssao.radius*3)
 pass.output=SSAOPass.OUTPUT.Default
 // SSAOPass composites blurred AO with multiply blending. Patch its copy shader
 // so the strength can be dialed from 0 (off) to 1 (full occlusion).
 pass.copyMaterial.uniforms.aoIntensity={value:ssao.intensity}
 pass.copyMaterial.fragmentShader='uniform sampler2D tDiffuse;uniform float opacity;uniform float aoIntensity;varying vec2 vUv;void main(){vec4 texel=texture2D(tDiffuse,vUv);float ao=mix(1.0,texel.r,aoIntensity);gl_FragColor=vec4(vec3(ao),opacity*texel.a);}'
 pass.copyMaterial.needsUpdate=true
 created.push(pass)
 return pass
}

function createColorGrade(created){
 const pass=new ShaderPass(new THREE.ShaderMaterial({
  uniforms:{
   tDiffuse:{value:null},
   contrast:{value:1},
   saturation:{value:1},
  },
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'uniform sampler2D tDiffuse;uniform float contrast;uniform float saturation;varying vec2 vUv;void main(){vec4 texel=texture2D(tDiffuse,vUv);vec3 color=texel.rgb;float luma=dot(color,vec3(0.2126,0.7152,0.0722));color=mix(vec3(luma),color,saturation);color=(color-0.5)*contrast+0.5;gl_FragColor=vec4(color,texel.a);}',
 }),'tDiffuse')
 created.push(pass)
 return pass
}

function PostProcessingRunner({ssao,bloom,contrast,saturation,onFailure,onDiagnostic}){
 const {gl,scene,camera,size}=useThree()
 const ssaoActive=Boolean(ssao?.enabled)
 const bloomActive=Boolean(bloom?.enabled)
 const selective=bloomActive&&Boolean(bloom.selective)
 const gradeActive=contrast!==1||saturation!==1
 const darkMaterial=useMemo(()=>new THREE.MeshBasicMaterial({color:0x000000}),[])

 const pipeline=useMemo(()=>{
  const created=[]
  const composers=[]
  const mainSsao=[],finalSsao=[]
  let mainComposer=null,bloomComposer=null,finalComposer=null
  let bloomPass=null,selectiveBloomPass=null,mixPass=null,gradePass=null

  if(!selective){
   const target=createRenderTarget(gl,512,512,bloomActive)
   mainComposer=new EffectComposer(gl,target)
   mainComposer.addPass(new RenderPass(scene,camera))
   if(ssaoActive){
    const pass=createSsaoPass(scene,camera,ssao,created)
    mainSsao.push(pass);mainComposer.addPass(pass)
   }
   if(bloomActive){
    bloomPass=createBloomPass(bloom)
    created.push(bloomPass);mainComposer.addPass(bloomPass)
   }
   if(gradeActive){gradePass=createColorGrade(created);mainComposer.addPass(gradePass)}
   const output=new OutputPass();created.push(output);mainComposer.addPass(output)
   composers.push(mainComposer)
  }else{
   const bloomTarget=createRenderTarget(gl,512,512,true)
   bloomComposer=new EffectComposer(gl,bloomTarget)
   bloomComposer.renderToScreen=false
   bloomComposer.addPass(new RenderPass(scene,camera))
   selectiveBloomPass=createBloomPass(bloom)
   created.push(selectiveBloomPass);bloomComposer.addPass(selectiveBloomPass)

   const finalTarget=createRenderTarget(gl,512,512)
   finalComposer=new EffectComposer(gl,finalTarget)
   finalComposer.addPass(new RenderPass(scene,camera))
   if(ssaoActive){
    const pass=createSsaoPass(scene,camera,ssao,created)
    finalSsao.push(pass);finalComposer.addPass(pass)
   }
   mixPass=new ShaderPass(new THREE.ShaderMaterial({
    uniforms:{
     baseTexture:{value:null},
     bloomTexture:{value:bloomComposer.readBuffer.texture},
    },
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:FINITE_BLOOM_RGB+'uniform sampler2D baseTexture;uniform sampler2D bloomTexture;varying vec2 vUv;void main(){gl_FragColor=texture2D(baseTexture,vUv)+vec4(finiteBloomRGB(texture2D(bloomTexture,vUv).rgb),0.0);}',
   }),'baseTexture')
   created.push(mixPass);finalComposer.addPass(mixPass)
   if(gradeActive){gradePass=createColorGrade(created);finalComposer.addPass(gradePass)}
   const output=new OutputPass();created.push(output);finalComposer.addPass(output)
   composers.push(bloomComposer,finalComposer)
  }
  return {mainComposer,bloomComposer,finalComposer,bloomPass,selectiveBloomPass,mixPass,gradePass,mainSsao,finalSsao,created,composers,selective}
  // oxlint-disable-next-line react-hooks/exhaustive-deps -- Mutable pass uniforms update in effects; rebuilding composers on every slider tick would be wasteful.
 },[gl,scene,camera,ssaoActive,bloomActive,selective,gradeActive,ssao?.quality])

 useEffect(()=>{
  const dpr=gl.getPixelRatio()
  for(const composer of pipeline.composers){
   // oxlint-disable-next-line react/immutability -- EffectComposer resize is imperative Three.js state.
   composer.setPixelRatio(dpr);composer.setSize(size.width,size.height)
  }
 },[pipeline,gl,size.width,size.height])

 useEffect(()=>{
  for(const pass of [pipeline.bloomPass,pipeline.selectiveBloomPass]){
   if(!pass)continue
   // oxlint-disable-next-line react/immutability -- UnrealBloomPass settings are imperative Three.js state.
   pass.strength=bloom.intensity
   // oxlint-disable-next-line react/immutability -- UnrealBloomPass settings are imperative Three.js state.
   pass.threshold=bloom.threshold
   // oxlint-disable-next-line react/immutability -- UnrealBloomPass settings are imperative Three.js state.
   pass.radius=bloom.radius
  }
 },[pipeline,bloom.intensity,bloom.threshold,bloom.radius])

 useEffect(()=>{
  if(!ssaoActive)return
  for(const pass of [...pipeline.mainSsao,...pipeline.finalSsao]){
   // oxlint-disable-next-line react/immutability -- SSAOPass settings are imperative Three.js state.
   pass.kernelRadius=ssao.radius
   // oxlint-disable-next-line react/immutability -- SSAOPass settings are imperative Three.js state.
   pass.maxDistance=Math.max(0.05,ssao.radius*3)
   // oxlint-disable-next-line react/immutability -- SSAO strength is a shader uniform.
   pass.copyMaterial.uniforms.aoIntensity.value=ssao.intensity
  }
 },[pipeline,ssaoActive,ssao?.radius,ssao?.intensity])

 useEffect(()=>{
  if(!pipeline.gradePass)return
  // oxlint-disable-next-line react/immutability -- Color-grade shader uniforms are imperative Three.js state.
  pipeline.gradePass.uniforms.contrast.value=contrast
  // oxlint-disable-next-line react/immutability -- Color-grade shader uniforms are imperative Three.js state.
  pipeline.gradePass.uniforms.saturation.value=saturation
 },[pipeline,contrast,saturation])

 useEffect(()=>()=>{
  onDiagnostic?.('post-processing','disposed',{composers:pipeline.composers.length})
  for(const composer of pipeline.composers)composer.dispose()
  for(const object of pipeline.created)object.dispose?.()
 },[pipeline,onDiagnostic])
 useEffect(()=>()=>darkMaterial.dispose(),[darkMaterial])

 useEffect(()=>{
  if(!onDiagnostic)return
  onDiagnostic('post-processing','initialized',{selective:pipeline.selective,composers:pipeline.composers.map(composer=>({passes:composer.passes.map(pass=>pass.constructor.name),readTarget:[composer.readBuffer.width,composer.readBuffer.height],writeTarget:[composer.writeBuffer.width,composer.writeBuffer.height],readTexture:composer.readBuffer.texture.uuid,type:composer.readBuffer.texture.type,samples:composer.readBuffer.samples,renderToScreen:composer.renderToScreen})),bloom:{enabled:bloomActive,intensity:bloom.intensity,threshold:bloom.threshold,radius:bloom.radius},ssao:ssaoActive})
 },[pipeline,onDiagnostic,bloomActive,ssaoActive,bloom.intensity,bloom.threshold,bloom.radius])
 const failed=useRef(false)
 useLayoutEffect(()=>{failed.current=false},[pipeline])
 useLayoutEffect(()=>{
  if(!onFailure)return
  const previous=gl.debug.onShaderError
  const reportShaderError=(context,program,vertexShader,fragmentShader)=>{
   failed.current=true
   onDiagnostic?.('shader','failed',{program:context.getProgramInfoLog(program),vertex:context.getShaderInfoLog(vertexShader),fragment:context.getShaderInfoLog(fragmentShader)})
   const detail=context.getProgramInfoLog(program)||context.getShaderInfoLog(fragmentShader)||'Shader compilation failed.'
   onFailure('A lighting shader failed. Showing the base render. '+detail.slice(0,300))
   previous?.(context,program,vertexShader,fragmentShader)
   console.error('[Model viewer shader]',detail)
  }
  gl.debug.onShaderError=reportShaderError
  return()=>{if(gl.debug.onShaderError===reportShaderError)gl.debug.onShaderError=previous}
 },[gl,onFailure,onDiagnostic])
 function renderPipeline(){
  for(const pass of [...pipeline.mainSsao,...pipeline.finalSsao]){
   // Camera clipping can adapt per frame (Deadpool), so refresh SSAO depth uniforms.
   pass.ssaoMaterial.uniforms.cameraNear.value=camera.near
   pass.ssaoMaterial.uniforms.cameraFar.value=camera.far
   pass.ssaoMaterial.uniforms.cameraProjectionMatrix.value.copy(camera.projectionMatrix)
   pass.ssaoMaterial.uniforms.cameraInverseProjectionMatrix.value.copy(camera.projectionMatrixInverse)
  }
  if(!pipeline.selective){
   pipeline.mainComposer.render()
   return
  }
  const hiddenGizmos=[],darkened=[]
  const previousBackground=scene.background
  // oxlint-disable-next-line react/immutability -- Temporary background swap during selective bloom.
  scene.background=BLACK
  scene.traverseVisible(node=>{
   if(node.userData?.isDiagnosticGizmo){hiddenGizmos.push(node);node.visible=false;return}
   if(node.isMesh&&!materialEmits(node.material)){darkened.push([node,node.material]);node.material=darkMaterial}
  })
  try{
   pipeline.bloomComposer.render()
  }finally{
   // A failed glow pass must never leave the base scene painted black.
   for(const [node,material] of darkened)node.material=material
   for(const node of hiddenGizmos)node.visible=true
   scene.background=previousBackground
  }
  // Track the actual ping-pong output, including after a composer resize/reset.
  pipeline.mixPass.uniforms.bloomTexture.value=pipeline.bloomComposer.readBuffer.texture
  pipeline.finalComposer.render()
 }
 useFrame(()=>{
  if(!onFailure){renderPipeline();return}
  const target=gl.getRenderTarget(),autoClear=gl.autoClear
  const clearColor=gl.getClearColor(new THREE.Color()).clone(),clearAlpha=gl.getClearAlpha()
  try{
   if(!failed.current)renderPipeline()
  }catch(error){
   failed.current=true
   onDiagnostic?.('post-processing','failed',{message:error?.message||String(error)})
   onFailure('Lighting effects could not render. Showing the base render. '+(error?.message||String(error)))
   console.error('[Model viewer post-processing]',error)
  }finally{
   gl.setRenderTarget(target)
   gl.setClearColor(clearColor,clearAlpha)
   gl.autoClear=autoClear
  }
  if(failed.current){
   // Only a confirmed pass/shader failure uses this recovery path. Keep the
   // interactive model, original materials, lights and saved bloom settings.
   gl.setRenderTarget(null)
   gl.autoClear=true
   try{gl.render(scene,camera)}finally{gl.setRenderTarget(target);gl.autoClear=autoClear}
  }
 },1)

 return null
}

export default function BloomEffects({ssao,bloom,contrast=1,saturation=1,onFailure,onDiagnostic}){
 const active=Boolean(ssao?.enabled)||Boolean(bloom?.enabled)||contrast!==1||saturation!==1
 if(!active)return null
 return <PostProcessingRunner ssao={{...DEFAULT_SSAO,...ssao}} bloom={{...DEFAULT_BLOOM,...bloom}} contrast={contrast} saturation={saturation} onFailure={onFailure} onDiagnostic={onDiagnostic}/>
}
