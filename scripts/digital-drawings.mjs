import {open,readdir,realpath} from 'node:fs/promises'
import path from 'node:path'

const virtualId='virtual:digital-drawings'
const resolvedId='\0'+virtualId
const extensions=new Set(['.jpg','.jpeg','.png','.webp','.gif','.avif','.bmp'])
const within=(root,file)=>{const relative=path.relative(root,file);return relative!==''&&!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative)}

async function validImage(file,extension){
 const handle=await open(file,'r')
 try{
  const bytes=Buffer.alloc(64)
  const {bytesRead}=await handle.read(bytes,0,bytes.length,0)
  if(bytesRead<12)return false
  if(extension==='.png')return bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&bytes.toString('ascii',12,16)==='IHDR'
  if(extension==='.jpg'||extension==='.jpeg')return bytes[0]===255&&bytes[1]===216&&bytes[2]===255
  if(extension==='.gif')return ['GIF87a','GIF89a'].includes(bytes.toString('ascii',0,6))
  if(extension==='.webp')return bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'
  if(extension==='.avif')return bytes.toString('ascii',4,8)==='ftyp'&&/avif|avis/.test(bytes.toString('ascii',8,bytesRead))
  return extension==='.bmp'&&bytes.toString('ascii',0,2)==='BM'
 }finally{await handle.close()}
}

// Do not follow symlinks or expose arbitrary files through the generated URLs.
export async function scanDrawings(publicDir){
 const folder=path.join(publicDir,'artworks','digital-drawing')
 let root,publicRoot
 try{publicRoot=await realpath(publicDir);root=await realpath(folder)}catch(error){if(error.code==='ENOENT')return [];throw error}
 if(!within(publicRoot,root))return []
 const images=[]
 async function walk(directory){
  for(const entry of await readdir(directory,{withFileTypes:true})){
   if(entry.name.startsWith('.')||entry.isSymbolicLink())continue
   const file=path.join(directory,entry.name)
   if(!within(root,await realpath(file)))continue
   if(entry.isDirectory()){await walk(file);continue}
   const extension=path.extname(entry.name).toLowerCase()
   if(!entry.isFile()||!extensions.has(extension)||!await validImage(file,extension))continue
   const relative=path.relative(root,file).split(path.sep).join('/')
   const title=path.basename(entry.name,extension).replace(/[_-]+/g,' ').replace(/\s+/g,' ').trim()||'Digital drawing'
   images.push({src:'/artworks/digital-drawing/'+relative.split('/').map(encodeURIComponent).join('/'),image:'digital-drawing/'+relative.split('/').map(encodeURIComponent).join('/'),title,name:relative})
  }
 }
 await walk(root)
 return images.sort((a,b)=>Number(/^cover\./i.test(b.name))-Number(/^cover\./i.test(a.name))||a.name.localeCompare(b.name,'en',{numeric:true,sensitivity:'base'}))
}

export default function digitalDrawings(){
 let publicDir
 return {name:'digital-drawings',configResolved(config){publicDir=config.publicDir},resolveId(id){if(id===virtualId)return resolvedId},async load(id){if(id===resolvedId)return 'export default '+JSON.stringify(await scanDrawings(publicDir))},configureServer(server){
  const folder=path.join(server.config.publicDir,'artworks','digital-drawing')
  server.watcher.add(folder)
  const refresh=file=>{if(file!==folder&&!within(folder,file))return;const module=server.moduleGraph.getModuleById(resolvedId);if(module)server.moduleGraph.invalidateModule(module);server.ws.send({type:'full-reload'})}
  server.watcher.on('add',refresh).on('unlink',refresh).on('change',refresh).on('addDir',refresh).on('unlinkDir',refresh)
  server.httpServer?.once('close',()=>{for(const event of ['add','unlink','change','addDir','unlinkDir'])server.watcher.off(event,refresh)})
 }}
}
