import * as THREE from 'three'

/**
 * Spider-Man's GLB stores its finished detail (raised webbing, eye borders,
 * chest emblem) as the fully-weighted Nomad layer `mesh.weights = [0, 1]`.
 *
 * That layer carries POSITION deltas plus COLOR_0/COLOR_1 paint, but its
 * NORMAL target is all zeroes. The exported base vertex normals describe the
 * *un-displaced* mesh, so Three.js moves every vertex onto the finished surface
 * while shading it with stale normals.
 *
 * Measured on the source mesh: the base normals reproduce the base geometry to
 * ~0.46°, while the fully-weighted surface needs normals that differ by up to
 * ~120° (mean ~28°) on the painted detail. That mismatch breaks the specular
 * response along the webbing, eye borders and emblem.
 *
 * Rebuild the missing normal target from the evaluated surface. Runtime-only
 * and non-destructive: only a BufferGeometry wrapper is cloned, the original
 * position/color/index arrays are shared, colors and materials are untouched,
 * and the source GLB on disk is never modified.
 */
export function restoreSpiderManMorphNormals(object,cloneGeometry){
 const geometries=new Set()
 let corrected=0

 object.traverseVisible(mesh=>{
  if(!mesh.isMesh)return
  const geometry=mesh.geometry
  const positions=geometry.morphAttributes?.position
  const influences=mesh.morphTargetInfluences
  if(!positions?.length||!influences?.length)return

  const index=geometry.getIndex()
  const basePosition=geometry.getAttribute('position')
  const baseNormal=geometry.getAttribute('normal')
  if(!index||!basePosition||!baseNormal)return

  const count=basePosition.count
  const active=[]
  let totalWeight=0
  for(let i=0;i<positions.length;i++){
   const weight=influences[i]
   const target=positions[i]
   if(!weight||!target||target.count!==count)continue
   active.push({index:i,weight,target})
   totalWeight+=weight
  }
  if(!active.length||totalWeight===0)return

  // Split active targets into ones that already ship a usable normal delta and
  // ones that need reconstructing, so authored data is never overwritten.
  const existing=geometry.morphAttributes.normal||[]
  const hasDelta=target=>{
   if(!target||target.itemSize!==3||target.count!==count)return false
   for(let v=0;v<count;v++)if(Math.abs(target.getX(v))+Math.abs(target.getY(v))+Math.abs(target.getZ(v))>1e-5)return true
   return false
  }
  const missing=[],known=[]
  for(const entry of active)(hasDelta(existing[entry.index])?known:missing).push(entry)
  if(!missing.length)return
  const missingWeight=missing.reduce((sum,entry)=>sum+entry.weight,0)
  if(missingWeight===0)return

  // Evaluate the surface Three.js will actually draw (base + weighted deltas).
  const evaluated=new Float32Array(count*3)
  for(let v=0;v<count;v++){
   evaluated[v*3]=basePosition.getX(v)
   evaluated[v*3+1]=basePosition.getY(v)
   evaluated[v*3+2]=basePosition.getZ(v)
  }
  for(const {weight,target} of active){
   for(let v=0;v<count;v++){
    evaluated[v*3]+=target.getX(v)*weight
    evaluated[v*3+1]+=target.getY(v)*weight
    evaluated[v*3+2]+=target.getZ(v)*weight
   }
  }

  // Area-weighted smooth normals of the evaluated surface, matching the
  // convention the GLB itself uses (base normals reproduce this to 0.46°).
  const computed=new Float32Array(count*3)
  const triangles=Math.floor(index.count/3)
  for(let t=0;t<triangles;t++){
   const ia=index.getX(t*3),ib=index.getX(t*3+1),ic=index.getX(t*3+2)
   const ax=evaluated[ia*3],ay=evaluated[ia*3+1],az=evaluated[ia*3+2]
   const bx=evaluated[ib*3],by=evaluated[ib*3+1],bz=evaluated[ib*3+2]
   const cx=evaluated[ic*3],cy=evaluated[ic*3+1],cz=evaluated[ic*3+2]
   const e1x=bx-ax,e1y=by-ay,e1z=bz-az
   const e2x=cx-ax,e2y=cy-ay,e2z=cz-az
   const nx=e1y*e2z-e1z*e2y,ny=e1z*e2x-e1x*e2z,nz=e1x*e2y-e1y*e2x
   computed[ia*3]+=nx;computed[ia*3+1]+=ny;computed[ia*3+2]+=nz
   computed[ib*3]+=nx;computed[ib*3+1]+=ny;computed[ib*3+2]+=nz
   computed[ic*3]+=nx;computed[ic*3+1]+=ny;computed[ic*3+2]+=nz
  }
  for(let v=0;v<count;v++){
   const length=Math.hypot(computed[v*3],computed[v*3+1],computed[v*3+2])
   if(length>1e-12){
    computed[v*3]/=length;computed[v*3+1]/=length;computed[v*3+2]/=length
   }else{
    computed[v*3]=baseNormal.getX(v);computed[v*3+1]=baseNormal.getY(v);computed[v*3+2]=baseNormal.getZ(v)
   }
  }

  // glTF morph targets are additive relative deltas. Three.js evaluates
  // normal = base * baseInfluence + Σ(weight * target), with baseInfluence 1 for
  // relative morphs. Solve the missing targets so that sum lands on `computed`,
  // after accounting for any authored targets that are already active.
  const relative=Boolean(geometry.morphTargetsRelative)
  const baseInfluence=relative?1:1-totalWeight
  const scale=1/missingWeight
  for(let v=0;v<count;v++){
   computed[v*3]=(computed[v*3]-baseNormal.getX(v)*baseInfluence)*scale
   computed[v*3+1]=(computed[v*3+1]-baseNormal.getY(v)*baseInfluence)*scale
   computed[v*3+2]=(computed[v*3+2]-baseNormal.getZ(v)*baseInfluence)*scale
  }
  for(const {weight,target} of known){
   for(let v=0;v<count;v++){
    computed[v*3]-=target.getX(v)*weight*scale
    computed[v*3+1]-=target.getY(v)*weight*scale
    computed[v*3+2]-=target.getZ(v)*weight*scale
   }
  }

  const nextNormals=[]
  for(let i=0;i<positions.length;i++)nextNormals[i]=existing[i]||new THREE.Float32BufferAttribute(new Float32Array(count*3),3)
  // Reuse the solver buffer when there is a single target; otherwise copy it so
  // each missing target owns an independent attribute array.
  for(const entry of missing){
   const delta=missing.length===1?computed:computed.slice()
   nextNormals[entry.index]=new THREE.Float32BufferAttribute(delta,3)
  }

  const cloned=cloneGeometry(geometry)
  cloned.morphAttributes.normal=nextNormals
  mesh.geometry=cloned
  geometries.add(cloned)
  corrected++
 })

 return {geometries,corrected}
}
