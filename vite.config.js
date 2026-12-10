import fs from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import digitalDrawings from './scripts/digital-drawings.mjs'
import { defineConfig } from 'vite'

function devPilotModels() {
  const pilotRoot = path.resolve(process.cwd(), 'optimized-pilots')
  return {
    name: 'dev-pilot-models',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__dev-pilots/', (req, res, next) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          next()
          return
        }
        const rel = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, '')
        const target = path.resolve(pilotRoot, rel)
        if (!rel || (!target.startsWith(pilotRoot + path.sep) && target !== pilotRoot) || !fs.existsSync(target) || !fs.statSync(target).isFile()) {
          res.statusCode = 404
          res.end('Pilot GLB not found.')
          return
        }
        const stat = fs.statSync(target)
        res.setHeader('Content-Type', rel.endsWith('.json') ? 'application/json' : 'model/gltf-binary')
        res.setHeader('Content-Length', String(stat.size))
        res.setHeader('Cache-Control', 'no-store')
        if (req.method === 'HEAD') {
          res.end()
          return
        }
        const stream = fs.createReadStream(target)
        req.on('close', () => stream.destroy())
        stream.pipe(res)
      })
    },
  }
}

function rewritePublicFontBase() {
  let base = '/'
  return {
    name: 'rewrite-public-font-base',
    configResolved(config) {
      base = config.base.endsWith('/') ? config.base : `${config.base}/`
    },
    transform(code, id) {
      if (id.endsWith(`${path.sep}src${path.sep}fonts.css`) || id.endsWith('/src/fonts.css')) {
        return { code: code.replaceAll('url(/fonts/', `url(${base}fonts/`), map: null }
      }
    },
  }
}

export default defineConfig(({ command, isPreview }) => ({
  base: process.env.VITE_BASE_PATH ?? (command === 'build' || isPreview ? '/sculpt-stroke-portfolio/' : '/'),
  build: { target: ['chrome90', 'safari15'] },
  plugins: [react(), digitalDrawings(), devPilotModels(), rewritePublicFontBase()],
  server: {
    allowedHosts: [
      'computational-suited-links-catch.trycloudflare.com'
    ]
  }
}))
