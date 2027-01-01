import { copyFile, cp } from 'node:fs/promises'
import { defineConfig } from 'vite'

// Preserve classic script order while the DOM adapters are migrated.
const assets = ['tropical.webp','draft-worker.js','fonts.css','sky.js','studio.js','studio.css','native-library.js','themes.js','themes.css','launcher.js','launcher.css','germinate.js','design.css','design.js','index.html','workspace-ui.js','app.js','pages.js','pages-ui.js','library.js','organize.js','tracos.js','style.css','editor-tools.js','export.js','performance.js','precision.js','typography.js','vectors.js','creative.js','components.js','components.css','formulas.js','charts.js','conditionals.js','tables.js','tables.css','tasks.js','tasks.css']
export default defineConfig({
  publicDir: false,
  build: {
    target: 'es2022',
    lib: {entry:'src/index.ts', name:'PalmCore', formats:['iife'], fileName:()=> 'core.js'},
    minify: false
  },
  plugins: [{
    name: 'palm-static',
    apply: 'build',
    buildStart() { for (const file of assets) this.addWatchFile(file) },
    async writeBundle() {
      await cp('fonts', 'dist/fonts', { recursive: true })
      await Promise.all(assets.map(file=>copyFile(file,'dist/'+file)))
      await copyFile('dist/core.js','core.js')
    }
  }]
})
