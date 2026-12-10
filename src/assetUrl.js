export function assetUrl(path){
 if(!path)return path
 if(/^(?:https?:)?\/\/|^(?:data|blob):/i.test(path))return path
 const base=import.meta.env.BASE_URL||'/'
 const prefix=base.endsWith('/')?base:`${base}/`
 if(prefix!=='/'&&path.startsWith(prefix))return path
 return `${prefix}${path.replace(/^\/+/,'')}`
}
