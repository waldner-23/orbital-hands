import { mkdirSync, writeFileSync } from 'node:fs'
// Dev server only: saves a guided gesture recording (joint positions, no pictures) into recordings/, on this computer.
const recorder = {
  name: 'gesture-recorder', apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/__recording', (req, res) => {
      if (req.method !== 'POST' || !/^http:\/\/(localhost|127\.0\.0\.1):5210$/.test(req.headers.origin || '')) { res.statusCode = 403; return res.end() }
      let body = '', size = 0
      req.on('data', c => { size += c.length; if (size > 2e7) req.destroy(); else body += c })
      req.on('end', () => {
        try { JSON.parse(body) } catch { res.statusCode = 400; return res.end() }
        const dir = new URL('./recordings/', import.meta.url); mkdirSync(dir, { recursive: true })
        writeFileSync(new URL(`zoom-${Date.now()}.json`, dir), body); res.end('saved')
      })
    })
  },
}
export default { plugins: [recorder], server: { host: 'localhost', watch: { ignored: ['**/recordings/**'] } } }
