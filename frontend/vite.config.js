import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const GALLERY_DIR = path.resolve(__dirname, 'public/gallery')
const IMAGE_EXT_REGEX = /\.(jpe?g|png|webp|avif|gif|svg|jfif)$/i

function formatGalleryTitle(filename) {
  const base = filename
    .replace(/\.[^/.]+$/, '')
    .replace(/^\d+[-_.\s]+/, '')
    .replace(/[-_]+/g, ' ')
    .trim()

  if (!base) return 'Gallery Artwork'
  return base.replace(/\b\w/g, (char) => char.toUpperCase())
}

function readGallerySlides() {
  if (!fs.existsSync(GALLERY_DIR)) {
    return []
  }

  const files = fs
    .readdirSync(GALLERY_DIR, { withFileTypes: true })
    .filter((entry) => entry.isFile() && IMAGE_EXT_REGEX.test(entry.name))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))

  return files.map((filename, index) => ({
    id: index + 1,
    filename,
    image: `/gallery/${encodeURIComponent(filename)}`,
    title: formatGalleryTitle(filename),
  }))
}

function publicGalleryPlugin() {
  const virtualModuleId = 'virtual:gallery-images'
  const resolvedVirtualId = `\0${virtualModuleId}`

  return {
    name: 'public-gallery-plugin',
    resolveId(id) {
      if (id === virtualModuleId) return resolvedVirtualId
    },
    load(id) {
      if (id === resolvedVirtualId) {
        const slides = readGallerySlides()
        return `export default ${JSON.stringify(slides)};`
      }
    },
    configureServer(server) {
      // Serve live /gallery/manifest.json during dev whenever fetched
      server.middlewares.use('/gallery/manifest.json', (_req, res) => {
        const slides = readGallerySlides()
        res.setHeader('Content-Type', 'application/json')
        res.setHeader('Cache-Control', 'no-store')
        res.end(JSON.stringify({ slides }))
      })

      // Watch public/gallery for added/removed/renamed images and trigger HMR
      if (fs.existsSync(GALLERY_DIR)) {
        server.watcher.add(GALLERY_DIR)
      }
      const reloadGallery = (changedPath) => {
        if (changedPath && changedPath.startsWith(GALLERY_DIR)) {
          const mod = server.moduleGraph.getModuleById(resolvedVirtualId)
          if (mod) {
            server.moduleGraph.invalidateModule(mod)
            server.ws.send({ type: 'full-reload' })
          }
        }
      }
      server.watcher.on('add', reloadGallery)
      server.watcher.on('unlink', reloadGallery)
    },
    generateBundle() {
      // Emit /gallery/manifest.json into production dist/ alongside copied public/gallery/* assets
      const slides = readGallerySlides()
      this.emitFile({
        type: 'asset',
        fileName: 'gallery/manifest.json',
        source: JSON.stringify({ slides }, null, 2),
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), publicGalleryPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('xlsx')) return 'vendor-xlsx';
          if (id.includes('framer-motion')) return 'vendor-motion';
          if (id.includes('lucide-react')) return 'vendor-icons';
          if (id.includes('react-router') || id.includes('react-dom') || id.includes(`${path.sep}react${path.sep}`)) {
            return 'vendor-react';
          }
        },
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
})
