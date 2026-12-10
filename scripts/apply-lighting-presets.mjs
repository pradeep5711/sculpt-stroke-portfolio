import {readFile,writeFile,mkdir,copyFile,rename,stat} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
import {validateLightingProfiles} from '../src/lightingProfileSchema.js'

const args=process.argv.slice(2),check=args.includes('--check'),input=args.find(arg=>arg!=='--check')
if(!input){console.error('Usage: node scripts/apply-lighting-presets.mjs <lighting-profiles.json> [--check]');process.exitCode=1}
else{
 try{
  const source=path.resolve(input)
  if((await stat(source)).size>1024*1024)throw new Error('Preset file exceeds 1 MB.')
  const incoming=validateLightingProfiles(JSON.parse(await readFile(source,'utf8')))
  if(!Object.keys(incoming).length)throw new Error('No model presets supplied.')
  const root=fileURLToPath(new URL('../',import.meta.url)),target=path.join(root,'src/modelLightingPresets.json')
  const existing=validateLightingProfiles(JSON.parse(await readFile(target,'utf8')))
  const output=JSON.stringify({...existing,...incoming},null,2)+'\n'
  if(check)console.log(`Valid: ${Object.keys(incoming).length} model preset(s). No files changed.`)
  else{
   const backup=path.join(root,'backups',`lighting-presets-${new Date().toISOString().replace(/[:.]/g,'-')}`)
   await mkdir(backup,{recursive:true});await copyFile(target,path.join(backup,'modelLightingPresets.json'))
   const temporary=target+'.tmp'
   await writeFile(temporary,output,'utf8');await rename(temporary,target)
   console.log(`Applied ${Object.keys(incoming).length} preset(s) to ${target}. Backup: ${backup}`)
   console.log('No build was run; dist was not modified.')
  }
 }catch(error){console.error(error.message);process.exitCode=1}
}
