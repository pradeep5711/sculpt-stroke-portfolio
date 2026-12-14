import {useEffect,useRef} from 'react'
import * as THREE from 'three'
import {assetUrl} from './assetUrl.js'

// Final 3-stage Kairo dark-fantasy hero environment:
// - Character assets: /artworks/hero/kairo-textured.webp (front-left, z = -1.2)
//                     /artworks/hero/kairo-wireframe.webp (middle, z = -2.4)
//                     /artworks/hero/kairo-ao.webp (rear-right, z = -3.6)
// - Lunar texture:    /artworks/hero/lunar-surface.jpg (NASA albedo, crimson-graded)
// - Environment:      /artworks/hero/hero-landscape.webp, hero-clouds.webp, hero-fog.webp
const fract=v=>v-Math.floor(v)
const hash1=n=>fract(Math.sin(n*127.1+311.7)*43758.5453)

const NOISE_GLSL=`
float hash2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
float vnoise(vec2 p){
 vec2 i=floor(p),f=fract(p);
 vec2 u=f*f*(3.0-2.0*f);
 return mix(mix(hash2(i),hash2(i+vec2(1.0,0.0)),u.x),
            mix(hash2(i+vec2(0.0,1.0)),hash2(i+vec2(1.0,1.0)),u.x),u.y);
}
float fbm3(vec2 p){
 float v=0.0,a=0.5;
 for(int i=0;i<3;i++){
  v+=a*vnoise(p);
  p=p*2.04+vec2(11.3,7.1);
  a*=0.5;
 }
 return v;
}
float fbm4(vec2 p){
 float v=0.0,a=0.5;
 for(int i=0;i<4;i++){
  v+=a*vnoise(p);
  p=p*2.07+vec2(15.7,9.3);
  a*=0.48;
 }
 return v;
}
`

// Selective 2.5D vertex animation for 1216x1294 left-facing Kairo WebP cutouts:
// Locks skull, horns, torso, arm/hand, and katana while animating hair, cloak, ribbons, and breathing.
const KAIRO_VERTEX_SHADER=`
 uniform float uTime;
 uniform float uPhase;
 varying vec2 vUv;

 float segDist(vec2 p,vec2 a,vec2 b){
  vec2 pa=p-a,ba=b-a;
  float h=clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0);
  return length(pa-ba*h);
 }

 void main(){
  vUv=uv;
  vec3 p=position;

  float headLock=smoothstep(0.47,0.40,uv.x)*smoothstep(0.68,0.75,uv.y)*smoothstep(0.17,0.24,uv.x);
  float torsoLock=smoothstep(0.58,0.48,uv.x)*smoothstep(0.22,0.31,uv.y)*smoothstep(0.74,0.65,uv.y)*smoothstep(0.15,0.24,uv.x);
  float legLock=smoothstep(0.56,0.45,uv.x)*smoothstep(0.27,0.17,uv.y)*smoothstep(0.12,0.22,uv.x);
  float swordDist=segDist(uv,vec2(0.15,0.55),vec2(0.70,0.10));
  float swordLock=1.0-smoothstep(0.034,0.070,swordDist);
  float rigid=clamp(headLock+torsoLock+legLock+swordLock,0.0,1.0);
  float freeMask=1.0-rigid;

  // Flowing silver hair (anchored at ponytail knot uv.x ~ 0.44, billowing right)
  float hairMask=smoothstep(0.45,0.85,uv.x)*smoothstep(0.57,0.70,uv.y)*smoothstep(0.99,0.88,uv.y)*freeMask;

  // Outer torn cloak & back crimson ribbons (anchored along shoulder seam uv.x ~ 0.53)
  float cloakMask=smoothstep(0.53,0.92,uv.x)*smoothstep(0.64,0.46,uv.y)*smoothstep(0.03,0.14,uv.y)*freeMask;

  // Left hanging crimson tassels & lower torn cloth fringe (strictly below katana hilt)
  float leftTassels=smoothstep(0.27,0.08,uv.x)*smoothstep(0.04,0.14,uv.y)*smoothstep(0.42,0.31,uv.y);
  float lowerFringe=smoothstep(0.24,0.09,uv.y)*smoothstep(0.02,0.08,uv.y)*smoothstep(0.08,0.25,uv.x)*smoothstep(0.62,0.44,uv.x);
  float ribbonMask=clamp(leftTassels+lowerFringe,0.0,1.0)*freeMask;

  float t=uTime+uPhase;
  float hairWave=sin(t*2.15+uv.x*9.5+uv.y*5.5);
  float hairGust=0.5+0.5*sin(t*1.25+uv.y*3.2);
  p.x+=(0.070*hairGust+0.038*hairWave)*hairMask;
  p.y+=0.048*sin(t*2.4+uv.x*10.5)*hairMask;
  p.z+=0.095*cos(t*1.9+uv.x*8.0)*hairMask;

  float cloakBillow=sin(t*1.45+uv.x*6.4+uv.y*4.2);
  float cloakRipple=sin(t*2.55+uv.x*11.5-uv.y*6.2)*0.28;
  p.x+=(0.082*(0.45+0.55*sin(t*1.15+uv.y*3.1))-0.030*cloakRipple)*cloakMask;
  p.y+=0.046*(cloakBillow+cloakRipple)*cloakMask;
  p.z+=0.17*(cloakBillow+cloakRipple)*cloakMask;

  float ribbonWave=sin(t*2.05+uv.y*10.5+uv.x*7.5);
  p.x+=(0.038+0.024*ribbonWave)*ribbonMask;
  p.y+=0.022*cos(t*2.3+uv.x*8.5)*ribbonMask;
  p.z+=0.075*ribbonWave*ribbonMask;

  // Subtle upper-chest breathing below neck/skull
  float chestZone=smoothstep(0.45,0.54,uv.y)*smoothstep(0.69,0.61,uv.y)*smoothstep(0.22,0.33,uv.x)*smoothstep(0.53,0.42,uv.x);
  float breath=sin(t*1.25);
  p.y+=breath*0.012*chestZone;
  p.z+=breath*0.008*chestZone;

  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);
 }
`

const KAIRO_FRAGMENT_SHADER=`
 uniform sampler2D uMap;
 uniform float uTime,uPhase,uReady,uBrightness,uEyeGlow,uCoolTint,uSoften;
 uniform vec3 uDepthMist;
 varying vec2 vUv;
 ${NOISE_GLSL}

 void main(){
  if(uReady<0.5)discard;
  vec4 tex=texture2D(uMap,vUv);
  if(tex.a<0.04)discard;

  vec2 stepUv=vec2(0.0024,0.0021);
  float aL=texture2D(uMap,vUv-vec2(stepUv.x,0.0)).a;
  float aR=texture2D(uMap,vUv+vec2(stepUv.x,0.0)).a;
  float aU=texture2D(uMap,vUv+vec2(0.0,stepUv.y)).a;
  float aD=texture2D(uMap,vUv-vec2(0.0,stepUv.y)).a;
  float avgA=(tex.a+aL+aR+aU+aD)*0.2;
  float softAlpha=tex.a*smoothstep(0.10,0.50,avgA);

  // Preserve original image clarity and costume detail with restored exposure
  vec3 baseCol=tex.rgb*uBrightness;
  baseCol=mix(baseCol,uDepthMist,uCoolTint);

  // Gentle contrast softening: lift crushed shadows and ease bright highlights (textured Kairo only)
  vec3 softened=vec3(0.05,0.055,0.07)+baseCol*0.86;
  softened=softened/(1.0+softened*0.12);
  baseCol=mix(baseCol,softened,uSoften);

  // Subtle pulsing crimson eye glow in skull sockets (active on textured Kairo)
  if(uEyeGlow>0.01){
   float redness=clamp((tex.r-max(tex.g,tex.b))*3.2,0.0,1.0);
   float eyeBox=smoothstep(0.26,0.30,vUv.x)*smoothstep(0.42,0.38,vUv.x)*smoothstep(0.75,0.78,vUv.y)*smoothstep(0.85,0.82,vUv.y);
   float eyePulse=eyeBox*smoothstep(0.22,0.62,redness)*(0.86+0.14*sin(uTime*1.6));
   baseCol+=vec3(0.76,0.10,0.12)*eyePulse*uEyeGlow;
  }

  // Subtle environmental light scattering along outer silhouette edge only (no interior exposure shift or blur)
  float edgeBand=clamp(1.0-smoothstep(0.32,0.92,avgA),0.0,1.0);
  float moonFacing=clamp((1.0-aR)*0.65+(1.0-aU)*0.75+(1.0-aL)*0.20,0.0,1.0);
  float upperWeight=smoothstep(0.18,0.82,vUv.y);
  vec3 envScatter=mix(vec3(0.050,0.056,0.074),vec3(0.26,0.042,0.058),moonFacing*upperWeight);
  baseCol+=envScatter*edgeBand*0.24;

  // Natural lower-cloak blending into rolling foreground mist (hip/hem zone only)
  float mistN=fbm3(vec2(vUv.x*4.4+uTime*0.14+uPhase*2.7,vUv.y*5.2-uTime*0.09));
  float lowerZone=1.0-smoothstep(0.04,0.30+mistN*0.06,vUv.y);
  vec3 lowerMistCol=mix(vec3(0.036,0.040,0.052),vec3(0.11,0.032,0.042),0.20*mistN);
  baseCol=mix(baseCol,lowerMistCol,lowerZone*0.58);

  softAlpha*=smoothstep(0.0,0.06+mistN*0.08,vUv.y);
  gl_FragColor=vec4(baseCol,softAlpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }
`

export default function HomeEnvironment({onUnsupported}){
 const container=useRef(null)
 const onUnsupportedRef=useRef(onUnsupported)

 useEffect(()=>{onUnsupportedRef.current=onUnsupported},[onUnsupported])

 useEffect(()=>{
  const host=container.current
  if(!host)return

  let renderer
  try{
   renderer=new THREE.WebGLRenderer({
    alpha:false,
    antialias:true,
    powerPreference:'low-power',
    stencil:false
   })
  }catch{
   onUnsupportedRef.current?.()
   return
  }

  const updatePixelRatio=()=>{
   const narrow=host.clientWidth<768
   renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,narrow?1.15:1.45))
  }

  renderer.setClearColor('#07080c')
  updatePixelRatio()
  renderer.outputColorSpace=THREE.SRGBColorSpace
  renderer.toneMapping=THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.0
  host.appendChild(renderer.domElement)

  const scene=new THREE.Scene()
  const camera=new THREE.PerspectiveCamera(44,1,0.5,240)
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)')

  let reduceMotion=reduced.matches
  let visible=true
  let documentVisible=!document.hidden
  let disposed=false
  let frame=0
  let lastTime=0
  let elapsed=0

  const targetPointer=new THREE.Vector2(0,0)
  const smoothPointer=new THREE.Vector2(0,0)
  const lookTarget=new THREE.Vector3(0,0,-10)
  let targetScroll=0
  let smoothScroll=0

  const root=new THREE.Group()
  scene.add(root)

  // 1. Dark charcoal sky backdrop with subtle crimson dusk near the horizon
  const sky=new THREE.Mesh(
   new THREE.PlaneGeometry(380,220),
   new THREE.ShaderMaterial({
    depthWrite:false,
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:`
     varying vec2 vUv;
     void main(){
      vec3 zenith=vec3(0.012,0.014,0.020);
      vec3 midCharcoal=vec3(0.036,0.038,0.048);
      vec3 duskCrimson=vec3(0.115,0.020,0.028);

      vec3 col=mix(duskCrimson,midCharcoal,smoothstep(0.06,0.44,vUv.y));
      col=mix(col,zenith,smoothstep(0.42,0.92,vUv.y));

      gl_FragColor=vec4(col,1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
     }
    `
   })
  )
  sky.position.set(0,8,-92)
  sky.renderOrder=-2
  root.add(sky)

  // 2. Large detailed crimson moon using real NASA lunar albedo texture (no synthetic rings or clipping)
  const moonUniforms={uTime:{value:0},uMap:{value:null},uReady:{value:0}}
  const moonMesh=new THREE.Mesh(
   new THREE.PlaneGeometry(54,54),
   new THREE.ShaderMaterial({
    transparent:true,
    depthWrite:false,
    uniforms:moonUniforms,
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:`
     uniform float uTime,uReady;
     uniform sampler2D uMap;
     varying vec2 vUv;
     void main(){
      if(uReady<0.5)discard;
      vec2 p=(vUv-0.5)*2.0;
      float dist=length(p),moonR=0.50;
      float edge=max(fwidth(dist)*1.5,0.002);
      float disc=1.0-smoothstep(moonR-edge,moonR+edge,dist);

      vec2 sphereXY=p/moonR;
      float sphereZ=sqrt(max(0.0,1.0-dot(sphereXY,sphereXY)));
      vec3 normal=normalize(vec3(sphereXY,max(sphereZ,0.001)));
      vec2 lunarUv=vec2(0.5+atan(normal.x,normal.z)/6.2831853,0.5+asin(clamp(normal.y,-1.0,1.0))/3.14159265);

      vec3 surface=texture2D(uMap,lunarUv).rgb;
      float albedo=dot(surface,vec3(0.2126,0.7152,0.0722));
      float contrastAlbedo=smoothstep(0.12,0.88,albedo);
      float light=0.45+0.55*max(dot(normal,normalize(vec3(-0.28,0.34,0.89))),0.0);

      // Pure rich crimson palette (deep blood maria to luminous scarlet highlands, not brown or orange)
      vec3 darkMaria=vec3(0.24,0.012,0.022);
      vec3 litCrimson=vec3(0.84,0.052,0.088);
      vec3 moonColor=mix(darkMaria,litCrimson,pow(contrastAlbedo,0.86))*light*1.08;

      float breath=0.95+0.05*sin(uTime*0.48);
      float halo=exp(-dist*dist*6.2)*0.18*breath;
      vec3 haloColor=vec3(0.26,0.018,0.028);
      vec3 color=mix(haloColor,moonColor,disc);
      float alpha=max(disc*0.96,halo)*(1.0-smoothstep(0.76,1.0,dist));

      gl_FragColor=vec4(color,alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
     }
    `
   })
  )
  moonMesh.position.set(16,8,-78)
  moonMesh.renderOrder=-1
  root.add(moonMesh)

  // 3. Drifting dark charcoal storm clouds (hero-clouds.webp) with subtle crimson illumination
  const cloudUniforms={uMap:{value:null},uReady:{value:0}}
  const cloudMat=new THREE.ShaderMaterial({
   transparent:true,
   depthWrite:false,
   uniforms:cloudUniforms,
   vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
   fragmentShader:`
    uniform sampler2D uMap;
    uniform float uReady;
    varying vec2 vUv;
    void main(){
     if(uReady<0.5)discard;
     vec4 tex=texture2D(uMap,vUv);
     if(tex.a<0.01)discard;
     gl_FragColor=vec4(tex.rgb,tex.a*0.66);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }
   `
  })
  const cloudGeo=new THREE.PlaneGeometry(1,1)
  const cloudConfigs=[
   {z:-70,yOffset:0.24,scaleW:1.55,scaleH:0.64,speed:0.014,phase:0.32,parallax:0.08},
   {z:-64,yOffset:0.14,scaleW:1.45,scaleH:0.56,speed:0.021,phase:0.72,parallax:0.12}
  ]
  const cloudMeshes=cloudConfigs.map((cfg)=>{
   const m=new THREE.Mesh(cloudGeo,cloudMat)
   m.renderOrder=0
   root.add(m)
   return {mesh:m,cfg}
  })

  // 4. Dedicated widescreen dark Japanese fantasy mountain landscape with temples, pagodas & torii gates
  const landscapeUniforms={uMap:{value:null},uReady:{value:0}}
  const landscapeMat=new THREE.ShaderMaterial({
   transparent:true,
   depthWrite:false,
   uniforms:landscapeUniforms,
   vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
   fragmentShader:`
    uniform sampler2D uMap;
    uniform float uReady;
    varying vec2 vUv;
    void main(){
     if(uReady<0.5)discard;
     vec4 tex=texture2D(uMap,vUv);
     if(tex.a<0.02)discard;
     // Subtle atmospheric grounding at the very bottom margin into Yaazhi transition
     vec3 col=mix(vec3(0.032,0.032,0.040),tex.rgb*0.92,smoothstep(0.0,0.14,vUv.y));
     gl_FragColor=vec4(col,tex.a);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }
   `
  })
  const landscapeMesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),landscapeMat)
  landscapeMesh.renderOrder=1
  root.add(landscapeMesh)

  // 5. Periodic distant flying crow silhouettes
  const crowCount=6
  const crowGeo=new THREE.PlaneGeometry(0.54,0.22,4,1)
  const crowSeeds=new Float32Array(crowCount)
  const crowOffsets=new Float32Array(crowCount*3)
  const crowSpeeds=new Float32Array(crowCount)

  for(let i=0;i<crowCount;i++){
   crowSeeds[i]=hash1(i*7.7+0.3)
   crowOffsets[i*3]=i*4.2
   crowOffsets[i*3+1]=1.4+hash1(i*4.3+1.1)*3.6
   crowOffsets[i*3+2]=-24-hash1(i*6.1+2.5)*16
   crowSpeeds[i]=0.72+hash1(i*9.1+0.6)*0.42
  }
  crowGeo.setAttribute('aSeed',new THREE.InstancedBufferAttribute(crowSeeds,1))
  crowGeo.setAttribute('aOffset',new THREE.InstancedBufferAttribute(crowOffsets,3))
  crowGeo.setAttribute('aSpeed',new THREE.InstancedBufferAttribute(crowSpeeds,1))

  const crowUniforms={uTime:{value:0}}
  const crowMat=new THREE.ShaderMaterial({
   transparent:true,
   depthWrite:false,
   side:THREE.DoubleSide,
   uniforms:crowUniforms,
   vertexShader:`
    attribute float aSeed;
    attribute vec3 aOffset;
    attribute float aSpeed;
    uniform float uTime;
    varying vec2 vUv;
    varying float vVis;
    void main(){
     vUv=uv;
     vec3 p=position;
     float wingSpan=abs(uv.x-0.5)*2.0;
     float flap=sin(uTime*(6.8+aSeed*2.8)+aSeed*18.0)*0.15*wingSpan;
     p.y+=flap;
     p.z+=abs(flap)*0.25;

     float period=22.0;
     float cycle=mod(uTime*aSpeed+aSeed*period,period);
     float crowVisible=smoothstep(0.0,1.4,cycle)*(1.0-smoothstep(8.4,10.2,cycle));
     vVis=crowVisible;

     float flightT=cycle/10.2;
     float px=mix(-18.0,22.0,flightT)+sin(uTime*0.7+aSeed*6.0)*0.5;
     float py=aOffset.y+sin(flightT*6.28+aSeed*6.28)*0.45+flightT*0.9;
     float pz=aOffset.z;

     vec3 worldPos=vec3(px,py,pz)+p*(0.72+aSeed*0.52);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(worldPos,1.0);
    }
   `,
   fragmentShader:`
    varying vec2 vUv;
    varying float vVis;
    void main(){
     if(vVis<0.02)discard;
     vec2 p=vUv*2.0-1.0;
     float wingCurve=abs(p.x);
     float thickness=mix(0.42,0.10,wingCurve);
     float yArch=p.y-0.16*sin(wingCurve*3.14159);
     float body=1.0-smoothstep(thickness*0.65,thickness,abs(yArch));
     float tipFade=1.0-smoothstep(0.75,1.0,wingCurve);
     float alpha=body*tipFade*vVis*0.80;
     if(alpha<0.03)discard;
     gl_FragColor=vec4(0.020,0.022,0.028,alpha);
    }
   `
  })
  const crows=new THREE.InstancedMesh(crowGeo,crowMat,crowCount)
  crows.frustumCulled=false
  crows.renderOrder=2
  const identity=new THREE.Matrix4()
  for(let i=0;i<crowCount;i++)crows.setMatrixAt(i,identity)
  crows.instanceMatrix.needsUpdate=true
  root.add(crows)

  // 6. Three-stage overlapping Kairo composition (1216x1294, aspect ~0.9397)
  //    Front-left:  kairo-textured.webp (order 6)
  //    Middle:      kairo-wireframe.webp (order 5)
  //    Rear-right:  kairo-ao.webp (order 4)
  const PLANE_W=8.2
  const PLANE_H=8.2*(1294/1216)
  const kairoGeo=new THREE.PlaneGeometry(PLANE_W,PLANE_H,96,144)

  const depthMist=new THREE.Color('#2c303b')

  const aoUniforms={
   uMap:{value:null},
   uTime:{value:0},
   uPhase:{value:0.86},
   uReady:{value:0},
   uBrightness:{value:0.70},
   uEyeGlow:{value:0.0},
   uCoolTint:{value:0.08},
   uDepthMist:{value:depthMist}
  }
  const wireUniforms={
   uMap:{value:null},
   uTime:{value:0},
   uPhase:{value:0.42},
   uReady:{value:0},
   uBrightness:{value:0.82},
   uEyeGlow:{value:0.0},
   uCoolTint:{value:0.04},
   uDepthMist:{value:depthMist}
  }
  const texUniforms={
   uMap:{value:null},
   uTime:{value:0},
   uPhase:{value:0.0},
   uReady:{value:0},
   uBrightness:{value:0.96},
   uSoften:{value:0.42},
   uEyeGlow:{value:0.55},
   uCoolTint:{value:0.0},
   uDepthMist:{value:depthMist}
  }

  const createKairoMaterial=(uniforms)=>new THREE.ShaderMaterial({
   transparent:true,
   depthWrite:false,
   uniforms,
   vertexShader:KAIRO_VERTEX_SHADER,
   fragmentShader:KAIRO_FRAGMENT_SHADER
  })

  const kairoAO=new THREE.Mesh(kairoGeo,createKairoMaterial(aoUniforms))
  kairoAO.renderOrder=4
  root.add(kairoAO)

  const kairoWireframe=new THREE.Mesh(kairoGeo,createKairoMaterial(wireUniforms))
  kairoWireframe.renderOrder=5
  root.add(kairoWireframe)

  const kairoTextured=new THREE.Mesh(kairoGeo,createKairoMaterial(texUniforms))
  kairoTextured.renderOrder=6
  root.add(kairoTextured)

  // 7. Organic rolling mist layers (hero-fog.webp + multi-octave curl deformation):
  //    - Distant mountain-valley mist (order 2)
  //    - Midground & inter-character atmospheric pockets (orders 3, 4.5, 5.5)
  //    - Visible foreground rolling mist across hips & lower cloaks (order 7)
  const fogTexUniform={value:null}
  const fogReadyUniform={value:0}
  const fogConfigs=[
   {z:-46.0,yFrac:-0.20,scaleW:1.68,scaleH:0.48,opacity:0.44,speed:0.09,rise:0.05,seed:0.13,scaleX:3.0,scaleY:2.1,swayFreq:0.05,riseFreq:0.08,scatter:0.30,parallax:0.20,order:2,textClear:0.0},
   {z:-46.0,yFrac:-0.18,scaleW:1.58,scaleH:0.44,opacity:0.38,speed:0.13,rise:0.07,seed:0.61,scaleX:3.7,scaleY:2.5,swayFreq:0.07,riseFreq:0.11,scatter:0.34,parallax:0.20,order:2,textClear:0.0},
   {z:-6.5,yFrac:-0.28,scaleW:1.58,scaleH:0.46,opacity:0.46,speed:0.14,rise:0.08,seed:0.27,scaleX:3.3,scaleY:2.3,swayFreq:0.08,riseFreq:0.12,scatter:0.26,parallax:0.52,order:3,textClear:0.40},
   {z:-3.0,yFrac:-0.30,scaleW:1.42,scaleH:0.44,opacity:0.28,speed:0.17,rise:0.09,seed:0.49,scaleX:3.9,scaleY:2.7,swayFreq:0.09,riseFreq:0.14,scatter:0.22,parallax:0.66,order:4.5,textClear:0.42},
   {z:-1.8,yFrac:-0.34,scaleW:1.44,scaleH:0.42,opacity:0.30,speed:0.20,rise:0.11,seed:0.74,scaleX:4.2,scaleY:2.8,swayFreq:0.10,riseFreq:0.15,scatter:0.22,parallax:0.76,order:5.5,textClear:0.45},
   {z:0.5,yFrac:-0.36,scaleW:1.56,scaleH:0.44,opacity:0.58,speed:0.23,rise:0.12,seed:0.39,scaleX:3.5,scaleY:2.4,swayFreq:0.09,riseFreq:0.14,scatter:0.20,parallax:0.86,order:7,textClear:0.48},
   {z:2.2,yFrac:-0.41,scaleW:1.50,scaleH:0.40,opacity:0.62,speed:0.29,rise:0.15,seed:0.83,scaleX:4.3,scaleY:2.9,swayFreq:0.11,riseFreq:0.17,scatter:0.18,parallax:1.08,order:7,textClear:0.54}
  ]

  const fogGeo=new THREE.PlaneGeometry(1,1)
  const fogLayers=fogConfigs.map((cfg)=>{
   const uniforms={
    uMap:fogTexUniform,
    uReady:fogReadyUniform,
    uTime:{value:0},
    uSpeed:{value:cfg.speed},
    uRise:{value:cfg.rise},
    uSeed:{value:cfg.seed},
    uScaleX:{value:cfg.scaleX},
    uScaleY:{value:cfg.scaleY},
    uOpacity:{value:cfg.opacity},
    uScatter:{value:cfg.scatter},
    uTextClear:{value:cfg.textClear}
   }
   const mat=new THREE.ShaderMaterial({
    transparent:true,
    depthWrite:false,
    uniforms,
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:`
     uniform sampler2D uMap;
     uniform float uReady,uTime,uSpeed,uRise,uSeed,uScaleX,uScaleY,uOpacity,uScatter,uTextClear;
     varying vec2 vUv;
     ${NOISE_GLSL}
     void main(){
      if(uReady<0.5)discard;

      vec2 p=vec2(vUv.x*uScaleX+uSeed*7.3,vUv.y*uScaleY+uSeed*4.1);
      // Organic curl & upward-rising eddies driven by multi-octave FBM
      float n1=fbm3(p*1.45+vec2(-uTime*uSpeed*0.65,-uTime*uRise*1.15));
      float n2=fbm3(p*1.95+vec2(5.2+uTime*uSpeed*0.45,-uTime*uRise*1.45));
      vec2 curl=vec2(n1-0.5,n2-0.46);

      float s1=fbm4(p*2.85+curl*1.75+vec2(-uTime*uSpeed*0.95,-uTime*uRise*1.65));
      float s2=fbm3(p*3.35-curl*1.35+vec2(3.1+uTime*uSpeed*0.55,-uTime*uRise*1.95));
      vec2 swirl=vec2(s1-0.5,s2-0.45);

      // Two-phase flow-advected sampling over hero-fog.webp (no rigid horizontal sliding)
      float phA=fract(uTime*uSpeed*0.55+uSeed);
      float phB=fract(phA+0.5);
      float wA=1.0-abs(2.0*phA-1.0);
      float wB=1.0-wA;

      vec2 baseUv=(vUv-0.5)*vec2(0.84,0.80)+0.5;
      vec2 flowA=curl*(0.20+0.12*(phA-0.5))+swirl*0.13+vec2(sin(phA*6.28318+vUv.y*3.2)*0.05,-(phA-0.5)*0.16);
      vec2 flowB=curl*(0.20+0.12*(phB-0.5))-swirl*0.12+vec2(cos(phB*6.28318+vUv.y*2.8)*0.05,-(phB-0.5)*0.16);
      vec2 uvA=clamp(baseUv+flowA,0.04,0.96);
      vec2 uvB=clamp((baseUv-0.5)*1.08+0.5+vec2(0.04,-0.02)+flowB,0.04,0.96);

      vec4 tex=texture2D(uMap,uvA)*wA+texture2D(uMap,uvB)*wB;

      // Irregular noise-eroded silhouette so mist never forms rectangular sheets or hard edges
      float edgeWarpY=curl.y*0.30+swirl.y*0.20;
      float edgeWarpX=curl.x*0.26+swirl.x*0.16;
      float vy=clamp(vUv.y+edgeWarpY,0.0,1.0);
      float vx=clamp(vUv.x+edgeWarpX,0.0,1.0);
      float vFade=smoothstep(0.03,0.34,vy)*(1.0-smoothstep(0.46,0.96,vy));
      float hFade=smoothstep(0.02,0.22,vx)*(1.0-smoothstep(0.78,0.98,vx));

      float wisps=smoothstep(0.20,0.82,fbm4(p*1.65+curl*1.85+vec2(-uTime*uSpeed*0.75,-uTime*uRise*1.35)));
      float curlingTendrils=smoothstep(0.28,0.78,fbm3(p*3.10+swirl*1.55+vec2(0.0,-uTime*uRise*1.90)));
      float density=tex.a*(0.48+0.44*wisps+0.32*curlingTendrils)*vFade*hFade;
      if(density<0.01)discard;

      // Environmental light scattering: cool mountain slate hollows + subtle crimson lunar scatter
      vec3 deepSlate=vec3(0.034,0.040,0.054);
      vec3 mistBase=mix(deepSlate,tex.rgb*0.86,0.58);
      float moonGlow=smoothstep(0.22,0.88,vUv.x)*smoothstep(0.28,0.86,vy)*(0.45+0.55*(1.0-wisps));
      vec3 crimsonScatter=vec3(0.22,0.032,0.045);
      vec3 mistCol=mix(mistBase,crimsonScatter,moonGlow*uScatter);

      float leftAtten=mix(1.0,mix(0.50,1.0,smoothstep(0.10,0.40,vUv.x)),uTextClear);
      gl_FragColor=vec4(mistCol,density*uOpacity*leftAtten);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
     }
    `
   })
   const mesh=new THREE.Mesh(fogGeo,mat)
   mesh.renderOrder=cfg.order
   root.add(mesh)
   return {mesh,cfg,uniforms}
  })

  // Load all 7 dedicated hero textures (restored WebP character pipeline + environment assets)
  const loader=new THREE.TextureLoader()
  const loadedTextures=[]
  let assetsSettled=0
  const TOTAL_ASSETS=7

  const loadAsset=(url,onReady)=>{
   loader.load(
    url,
    (tex)=>{
     if(disposed){tex.dispose();return}
     tex.colorSpace=THREE.SRGBColorSpace
     tex.anisotropy=4
     tex.minFilter=THREE.LinearMipmapLinearFilter
     tex.generateMipmaps=true
     tex.needsUpdate=true
     loadedTextures.push(tex)
     onReady(tex)
     assetsSettled++
     render()
    },
    undefined,
    ()=>{
     assetsSettled++
     render()
    }
   )
  }

  loadAsset(assetUrl('/artworks/hero/kairo-ao.webp'),(t)=>{aoUniforms.uMap.value=t;aoUniforms.uReady.value=1})
  loadAsset(assetUrl('/artworks/hero/kairo-wireframe.webp'),(t)=>{wireUniforms.uMap.value=t;wireUniforms.uReady.value=1})
  loadAsset(assetUrl('/artworks/hero/kairo-textured.webp'),(t)=>{texUniforms.uMap.value=t;texUniforms.uReady.value=1})
  loadAsset(assetUrl('/artworks/hero/lunar-surface.jpg'),(t)=>{moonUniforms.uMap.value=t;moonUniforms.uReady.value=1})
  loadAsset(assetUrl('/artworks/hero/hero-landscape.webp'),(t)=>{landscapeUniforms.uMap.value=t;landscapeUniforms.uReady.value=1})
  loadAsset(assetUrl('/artworks/hero/hero-clouds.webp'),(t)=>{cloudUniforms.uMap.value=t;cloudUniforms.uReady.value=1})
  loadAsset(assetUrl('/artworks/hero/hero-fog.webp'),(t)=>{fogTexUniform.value=t;fogReadyUniform.value=1})

  // 8. Crimson petals whooshing left-to-right across far, mid, and foreground depths
  const petalCount=72
  const petalGeo=new THREE.PlaneGeometry(0.24,0.12,2,1)
  const pSeeds=new Float32Array(petalCount)
  const pSpeeds=new Float32Array(petalCount)
  const pScales=new Float32Array(petalCount)
  const pOffsets=new Float32Array(petalCount*3)

  for(let i=0;i<petalCount;i++){
   const seed=hash1(i*13.7+0.4)
   const layerRoll=hash1(i*19.3+0.7)
   let z,scale,speed
   if(layerRoll<0.45){
    z=-18+hash1(i*9.1+2.4)*10
    scale=0.38+hash1(i*8.3+1.7)*0.34
    speed=0.85+hash1(i*5.1+2.2)*0.65
   }else if(layerRoll<0.80){
    z=-7+hash1(i*9.1+2.4)*8
    scale=0.72+hash1(i*8.3+1.7)*0.52
    speed=1.35+hash1(i*5.1+2.2)*0.95
   }else{
    z=2.0+hash1(i*9.1+2.4)*4.6
    scale=1.25+hash1(i*8.3+1.7)*0.85
    speed=2.30+hash1(i*5.1+2.2)*1.25
   }
   pSeeds[i]=seed
   pSpeeds[i]=speed
   pScales[i]=scale
   pOffsets[i*3]=(hash1(i*3.7+0.9)*2-1)*18
   pOffsets[i*3+1]=(hash1(i*6.9+1.3)*2-1)*7
   pOffsets[i*3+2]=z
  }
  petalGeo.setAttribute('aSeed',new THREE.InstancedBufferAttribute(pSeeds,1))
  petalGeo.setAttribute('aSpeed',new THREE.InstancedBufferAttribute(pSpeeds,1))
  petalGeo.setAttribute('aScale',new THREE.InstancedBufferAttribute(pScales,1))
  petalGeo.setAttribute('aOffset',new THREE.InstancedBufferAttribute(pOffsets,3))

  const petalUniforms={uTime:{value:0}}
  const petalMat=new THREE.ShaderMaterial({
   transparent:true,
   depthWrite:false,
   side:THREE.DoubleSide,
   uniforms:petalUniforms,
   vertexShader:`
    attribute float aSeed,aSpeed,aScale;
    attribute vec3 aOffset;
    uniform float uTime;
    varying vec2 vUv;
    varying float vAlpha,vSeed,vBlur;
    mat3 rotY(float a){float c=cos(a),s=sin(a);return mat3(c,0.0,-s,0.0,1.0,0.0,s,0.0,c);}
    mat3 rotX(float a){float c=cos(a),s=sin(a);return mat3(1.0,0.0,0.0,0.0,c,s,0.0,-s,c);}
    mat3 rotZ(float a){float c=cos(a),s=sin(a);return mat3(c,s,0.0,-s,c,0.0,0.0,0.0,1.0);}
    void main(){
     vUv=uv;
     vSeed=aSeed;
     float t=uTime*aSpeed;
     vec3 curved=position;
     curved.z+=sin(uv.x*3.14159)*0.025;

     mat3 rot=rotY(t*1.65+aSeed*6.28)*rotX(t*1.15+aSeed*9.42)*rotZ(sin(t*1.2+aSeed*4.0)*0.95+aSeed*3.14);
     vec3 local=rot*(curved*aScale);

     float px=mod(aOffset.x+uTime*1.90*aSpeed+18.0,36.0)-18.0;
     float py=mod(aOffset.y-uTime*0.28*aSpeed+7.5,15.0)-7.5+sin(t*1.05+aSeed*12.56)*0.62;
     float pz=aOffset.z+cos(t*0.65+aSeed*5.0)*0.55;

     float blurFactor=smoothstep(1.4,5.8,pz)*smoothstep(2.05,3.25,aSpeed);
     local.x*=1.0+blurFactor*0.72;
     vBlur=blurFactor;

     float fadeX=smoothstep(-18.0,-13.5,px)*(1.0-smoothstep(13.5,18.0,px));
     float fadeY=smoothstep(-7.5,-4.8,py)*(1.0-smoothstep(4.8,7.5,py));
     float depthVis=mix(0.55,1.0,smoothstep(-18.0,2.5,pz));
     vAlpha=fadeX*fadeY*depthVis;

     gl_Position=projectionMatrix*modelViewMatrix*vec4(vec3(px,py,pz)+local,1.0);
    }
   `,
   fragmentShader:`
    varying vec2 vUv;
    varying float vAlpha,vSeed,vBlur;
    void main(){
     vec2 p=vUv*2.0-1.0;
     p.y*=1.38+0.36*p.x+0.14*sin(p.x*3.1);
     float r=length(p);

     float innerEdge=mix(0.58,0.22,vBlur);
     float shape=1.0-smoothstep(innerEdge,0.96,r);
     if(shape<0.02)discard;

     vec3 deepCrimson=vec3(0.32,0.036,0.058);
     vec3 mutedRed=vec3(0.66,0.125,0.16);
     vec3 rimHighlight=vec3(0.84,0.25,0.27);

     vec3 col=mix(deepCrimson,mutedRed,smoothstep(0.15,0.85,vSeed));
     float edgeCatch=smoothstep(0.45,0.85,r)*(1.0-vBlur*0.7);
     col=mix(col,rimHighlight,edgeCatch*0.26);

     float baseOpacity=mix(0.86,0.54,vBlur);
     gl_FragColor=vec4(col,shape*vAlpha*baseOpacity);
    }
   `
  })
  const petals=new THREE.InstancedMesh(petalGeo,petalMat,petalCount)
  petals.frustumCulled=false
  petals.renderOrder=8
  for(let i=0;i<petalCount;i++)petals.setMatrixAt(i,identity)
  petals.instanceMatrix.needsUpdate=true
  root.add(petals)

  function updateScrollTarget(){
   const h=Math.max(host.clientHeight,window.innerHeight,1)
   targetScroll=Math.min(Math.max(window.scrollY/h,0),1.35)
  }

  function render(){
   if(disposed||!visible||!documentVisible)return

   const w=host.clientWidth
   const h=Math.max(host.clientHeight,1)
   const aspect=w/h
   const narrow=w<768
   const px=reduceMotion||narrow?0:targetPointer.x
   const py=reduceMotion||narrow?0:targetPointer.y

   smoothPointer.x+=(px-smoothPointer.x)*0.05
   smoothPointer.y+=(py-smoothPointer.y)*0.05
   smoothScroll+=((reduceMotion?0:targetScroll)-smoothScroll)*0.07

   camera.position.x=smoothPointer.x*0.50
   camera.position.y=smoothPointer.y*0.20-smoothScroll*0.70
   camera.position.z=12.2-smoothScroll*1.70
   lookTarget.set(smoothPointer.x*0.18,-smoothScroll*0.50,-12)
   camera.aspect=aspect
   camera.updateProjectionMatrix()
   camera.lookAt(lookTarget)
   camera.updateMatrixWorld(true)

   const frontZ=-1.2
   const wireZ=-2.4
   const aoZ=-3.6

   const calcPlaneBounds=(z)=>{
    const dist=camera.position.z-z
    const hh=dist*Math.tan(THREE.MathUtils.degToRad(22))
    return {dist,hh,hw:hh*aspect}
   }

   const fBounds=calcPlaneBounds(frontZ)
   const wBounds=calcPlaneBounds(wireZ)
   const aBounds=calcPlaneBounds(aoZ)

   // Head-to-hip framing with all three heads aligned at the same vertical level (no staircase).
   // Textured Kairo sits front-left, Wireframe in the middle, AO rear-right.
   const topClearFrac=narrow?0.10:Math.min(110/h,0.16)
   const bottomNdc=narrow?-0.38:-1.02
   const spanFrac=(1-topClearFrac)-bottomNdc*0.5-0.5
   const availHeightWorld=Math.max(0.45,spanFrac)*(2*fBounds.hh)

   const frontScale=narrow
    ?Math.min(availHeightWorld/PLANE_H,(fBounds.hw*0.98)/PLANE_W)
    :Math.min(1.18,availHeightWorld/PLANE_H,(fBounds.hw*0.92)/PLANE_W)

   // Perspective-compensated scales keep all three figures nearly equal in height
   const wireScale=frontScale*(wBounds.dist/Math.max(fBounds.dist,1))*0.985
   const aoScale=frontScale*(aBounds.dist/Math.max(fBounds.dist,1))*0.97

   const projFrontWidthNdc=(PLANE_W*frontScale)/Math.max(fBounds.hw,0.01)
   const faceStepNdc=narrow?Math.min(0.40,projFrontWidthNdc*0.41):Math.min(0.41,projFrontWidthNdc*0.435)

   const ndcFront=narrow?(0.02-faceStepNdc):0.01
   const ndcWire=ndcFront+faceStepNdc
   const ndcAO=ndcFront+faceStepNdc*2

   const headUOffset=0.15
   const headVOffset=0.30
   const screenAnchor=(x,y,z)=>{
    const point=new THREE.Vector3(x,y,0).unproject(camera)
    const ray=point.sub(camera.position)
    return camera.position.clone().addScaledVector(ray,(z-camera.position.z)/ray.z)
   }
   const headNdcY=bottomNdc+0.80*(PLANE_H*frontScale)/Math.max(fBounds.hh,0.01)
   const frontAnchor=screenAnchor(ndcFront,headNdcY,frontZ)
   const wireAnchor=screenAnchor(ndcWire,headNdcY,wireZ)
   const aoAnchor=screenAnchor(ndcAO,headNdcY,aoZ)

   const frontY=frontAnchor.y-headVOffset*(PLANE_H*frontScale)
   const wireY=wireAnchor.y-headVOffset*(PLANE_H*wireScale)
   const aoY=aoAnchor.y-headVOffset*(PLANE_H*aoScale)

   kairoTextured.scale.setScalar(frontScale)
   kairoTextured.position.set(
    frontAnchor.x+headUOffset*(PLANE_W*frontScale)-smoothPointer.x*0.30,
    frontY-smoothPointer.y*0.12+smoothScroll*0.60,
    frontZ
   )

   kairoWireframe.scale.setScalar(wireScale)
   kairoWireframe.position.set(
    wireAnchor.x+headUOffset*(PLANE_W*wireScale)-smoothPointer.x*0.20,
    wireY-smoothPointer.y*0.09+smoothScroll*0.52,
    wireZ
   )

   kairoAO.scale.setScalar(aoScale)
   kairoAO.position.set(
    aoAnchor.x+headUOffset*(PLANE_W*aoScale)-smoothPointer.x*0.11,
    aoY-smoothPointer.y*0.06+smoothScroll*0.44,
    aoZ
   )

   // Anchor crimson moon directly behind and slightly above textured Kairo's head
   const moonZ=-78
   const moonScale=narrow?1.08:Math.min(1.82,Math.max(1.42,frontScale*1.48))
   kairoTextured.updateMatrixWorld(true)
   const headProjection=kairoTextured.localToWorld(new THREE.Vector3(
    -headUOffset*PLANE_W,headVOffset*PLANE_H,0
   )).project(camera)
   const moonAnchor=screenAnchor(headProjection.x,headProjection.y+0.07,moonZ)
   moonMesh.scale.setScalar(moonScale)
   moonMesh.position.copy(moonAnchor)

   const activeTime=reduceMotion?0:elapsed
   moonUniforms.uTime.value=activeTime

   // Size & position widescreen Japanese mountain landscape behind characters and in front of moon
   const landZ=-56
   const landBounds=calcPlaneBounds(landZ)
   const landAspect=16/9
   const landW=Math.max(landBounds.hw*2.18,landBounds.hh*2.18*landAspect)
   const landH=landW/landAspect
   landscapeMesh.scale.set(landW,landH,1)
   landscapeMesh.position.set(
    camera.position.x*0.65-smoothPointer.x*0.48,
    camera.position.y*0.65-landBounds.hh*0.04-smoothPointer.y*0.14+smoothScroll*0.34,
    landZ
   )

   // Animate drifting storm cloud layers with wrapping horizontal motion & parallax
   for(const {mesh,cfg} of cloudMeshes){
    const b=calcPlaneBounds(cfg.z)
    const cw=b.hw*2*cfg.scaleW
    const ch=b.hh*2*cfg.scaleH
    const spanX=b.hw*2+cw
    const drift=(fract(cfg.phase+activeTime*cfg.speed)-0.5)*spanX
    mesh.scale.set(cw,ch,1)
    mesh.position.set(
     camera.position.x*0.85+drift-smoothPointer.x*cfg.parallax,
     camera.position.y*0.85+b.hh*2*cfg.yOffset-smoothPointer.y*cfg.parallax*0.3+smoothScroll*cfg.parallax*0.4,
     cfg.z
    )
   }

   // Animate valley, inter-character, and hip-level foreground mist organically (motion driven by curl shader)
   for(const {mesh,cfg,uniforms} of fogLayers){
    const b=calcPlaneBounds(cfg.z)
    const fw=b.hw*2*cfg.scaleW
    const fh=b.hh*2*cfg.scaleH
    const swayX=Math.sin(activeTime*cfg.swayFreq+cfg.seed*6.283)*b.hw*0.03
    const swellY=Math.sin(activeTime*cfg.riseFreq+cfg.seed*4.1)*b.hh*0.018
    uniforms.uTime.value=activeTime
    mesh.scale.set(fw,fh,1)
    mesh.position.set(
     camera.position.x+swayX-smoothPointer.x*cfg.parallax,
     camera.position.y+b.hh*2*cfg.yFrac+swellY-smoothPointer.y*cfg.parallax*0.20+smoothScroll*cfg.parallax*0.38,
     cfg.z
    )
   }

   aoUniforms.uTime.value=activeTime
   wireUniforms.uTime.value=activeTime
   texUniforms.uTime.value=activeTime
   crowUniforms.uTime.value=activeTime
   petalUniforms.uTime.value=activeTime
   petals.position.x=-smoothPointer.x*0.85

   renderer.render(scene,camera)
   host.dataset.ready=String(assetsSettled>=TOTAL_ASSETS)
  }

  function animate(now){
   frame=0
   if(disposed||reduceMotion||!visible||!documentVisible)return
   const delta=lastTime?Math.min((now-lastTime)/1000,0.05):0.016
   lastTime=now
   elapsed+=delta
   render()
   frame=requestAnimationFrame(animate)
  }

  function start(){
   if(disposed)return
   render()
   if(!reduceMotion&&visible&&documentVisible&&!frame){
    lastTime=0
    frame=requestAnimationFrame(animate)
   }
  }

  function resize(){
   updatePixelRatio()
   renderer.setSize(host.clientWidth,host.clientHeight,false)
   updateScrollTarget()
   start()
  }

  function move(event){
   const rect=host.getBoundingClientRect()
   targetPointer.set(
    ((event.clientX-rect.left)/Math.max(rect.width,1))*2-1,
    1-((event.clientY-rect.top)/Math.max(rect.height,1))*2
   )
  }

  function motion(){
   reduceMotion=reduced.matches
   cancelAnimationFrame(frame)
   frame=0
   lastTime=0
   start()
  }

  function visibility(){
   documentVisible=!document.hidden
   lastTime=0
   if(!documentVisible){
    cancelAnimationFrame(frame)
    frame=0
   }else{
    start()
   }
  }

  function contextLost(event){
   event.preventDefault()
   host.dataset.ready='false'
   cancelAnimationFrame(frame)
   frame=0
  }

  function contextRestored(){
   lastTime=0
   start()
  }

  const resizeObserver=new ResizeObserver(resize)
  resizeObserver.observe(host)

  const intersection=new IntersectionObserver(([entry])=>{
   visible=entry.isIntersecting
   lastTime=0
   if(!visible){
    cancelAnimationFrame(frame)
    frame=0
   }else{
    start()
   }
  })
  intersection.observe(host)

  window.addEventListener('pointermove',move,{passive:true})
  window.addEventListener('scroll',updateScrollTarget,{passive:true})
  document.addEventListener('visibilitychange',visibility)
  reduced.addEventListener('change',motion)
  renderer.domElement.addEventListener('webglcontextlost',contextLost)
  renderer.domElement.addEventListener('webglcontextrestored',contextRestored)

  resize()

  return()=>{
   disposed=true
   cancelAnimationFrame(frame)
   resizeObserver.disconnect()
   intersection.disconnect()
   window.removeEventListener('pointermove',move)
   window.removeEventListener('scroll',updateScrollTarget)
   document.removeEventListener('visibilitychange',visibility)
   reduced.removeEventListener('change',motion)
   renderer.domElement.removeEventListener('webglcontextlost',contextLost)
   renderer.domElement.removeEventListener('webglcontextrestored',contextRestored)

   const geometries=new Set()
   const materials=new Set()
   scene.traverse((obj)=>{
    if(obj.geometry)geometries.add(obj.geometry)
    if(obj.material){
     for(const m of Array.isArray(obj.material)?obj.material:[obj.material]){
      materials.add(m)
     }
    }
   })
   loadedTextures.forEach((t)=>t.dispose())
   geometries.forEach((g)=>g.dispose())
   materials.forEach((m)=>m.dispose())
   renderer.dispose()
   renderer.forceContextLoss()
   renderer.domElement.remove()
  }
 },[])

 return <div className="cinema-environment" ref={container}/>
}
