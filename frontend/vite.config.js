import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'
import { listFiles, readService } from './shared/inventory.js'

// Match nginx's directory index and plain-text responses without a second server.
function serveInventory(server) {
  server.middlewares.use('/services', async (req, res) => {
    const name = req.url.split('?')[0].slice(1)
    res.setHeader('Cache-Control', 'no-store')
    try {
      if (!name) {
        const files = await listFiles()
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify(files.map((name) => ({ name }))))
      } else {
        const text = await readService(name)
        res.setHeader('Content-Type', 'text/plain; charset=utf-8')
        res.end(text)
      }
    } catch {
      res.writeHead(404).end()
    }
  })
}

export default defineConfig({
  plugins: [
    svelte(),
    { name: 'local-services', configureServer: serveInventory, configurePreviewServer: serveInventory },
  ],
})
