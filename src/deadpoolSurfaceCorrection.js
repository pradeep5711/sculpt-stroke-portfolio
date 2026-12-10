// Verified against the current Deadpool GLB. These are redundant instances, not
// costume-region visibility rules. All pairs are revalidated before suppression.
const duplicatePairs=[[1,56],[2,58],[4,59],[10,98],[12,104],[16,66],[17,67],[20,68],[21,69],[33,73],[39,75],[44,79],[48,83],[48,121],[48,122],[48,124],[48,154],[48,155],[48,157],[49,84],[49,128],[49,129],[49,131],[49,161],[49,162],[49,164],[50,85],[50,135],[50,136],[50,138],[50,168],[50,169],[50,171],[53,87],[94,142],[100,102],[106,108],[109,145],[110,146],[112,147],[113,148],[116,149],[117,150],[119,152],[120,123],[120,125],[120,126],[120,153],[120,156],[120,158],[120,159],[127,130],[127,132],[127,133],[127,160],[127,163],[127,165],[127,166],[134,137],[134,139],[134,140],[134,167],[134,170],[134,172],[134,173],[141,174]]

function sameAttribute(a,b){
 if(a===b)return true
 if(!a||!b||a.count!==b.count||a.itemSize!==b.itemSize||a.normalized!==b.normalized)return false
 if(!a.isInterleavedBufferAttribute&&!b.isInterleavedBufferAttribute){
  if(a.array.constructor!==b.array.constructor||a.array.length!==b.array.length)return false
  for(let i=0;i<a.array.length;i++)if(a.array[i]!==b.array[i])return false
 }else{
  for(let i=0;i<a.count;i++)for(let c=0;c<a.itemSize;c++)if(a.getComponent(i,c)!==b.getComponent(i,c))return false
 }
 return true
}
function sameGeometry(a,b){
 if(a===b)return true
 if(!sameAttribute(a.index,b.index))return false
 const names=Object.keys(a.attributes)
 if(names.length!==Object.keys(b.attributes).length||names.some(name=>!sameAttribute(a.attributes[name],b.attributes[name])))return false
 const morphs=Object.keys(a.morphAttributes)
 if(a.morphTargetsRelative!==b.morphTargetsRelative||morphs.length!==Object.keys(b.morphAttributes).length)return false
 return morphs.every(name=>a.morphAttributes[name].length===b.morphAttributes[name]?.length&&a.morphAttributes[name].every((attribute,index)=>sameAttribute(attribute,b.morphAttributes[name][index])))
}
function sameSourceMaterial(parser,a,b){
 const meshes=[a,b].map(index=>parser.json.meshes[parser.json.nodes[index].mesh])
 if(meshes[0].primitives.length!==1||meshes[1].primitives.length!==1)return false
 const material=mesh=>JSON.stringify(parser.json.materials[mesh.primitives[0].material])
 if(material(meshes[0])!==material(meshes[1]))return false
 return ['factorRoughness','factorMetalness','smooth_shading'].every(key=>meshes[0].extras?.nomad?.[key]===meshes[1].extras?.nomad?.[key])
}

export function correctDeadpoolDuplicateSurfaces(object,clones,parser){
 const nodeIds=new Map(),visible=new Set()
 object.updateMatrixWorld(true)
 object.traverseVisible(node=>visible.add(node))
 for(const [original,clone] of clones){
  const index=parser.associations.get(original)?.nodes
  if(index!==undefined&&clone.isMesh&&visible.has(clone))nodeIds.set(index,clone)
 }
 let removed=0
 for(const [keepId,copyId] of duplicatePairs){
  const keep=nodeIds.get(keepId),copy=nodeIds.get(copyId)
  if(!keep||!copy||!keep.visible||!copy.visible||keep.isSkinnedMesh||copy.isSkinnedMesh||copy.children.length)continue
  // Round-off tolerance only; never merge distinct, offset armor layers.
  if(keep.matrixWorld.elements.some((n,i)=>Math.abs(n-copy.matrixWorld.elements[i])>1e-12))continue
  if(JSON.stringify(keep.morphTargetInfluences||[])!==JSON.stringify(copy.morphTargetInfluences||[]))continue
  if(!sameSourceMaterial(parser,keepId,copyId)||!sameGeometry(keep.geometry,copy.geometry))continue
  copy.visible=false;removed++
 }
 return removed
}
