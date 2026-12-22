// Stories never load the editor's own Vite config: its files plugin would serve, and change, the
// real files in the data directory.
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
  // As in the editor: pre-bundling would move harfbuzzjs away from its .wasm file.
  optimizeDeps: { exclude: ['harfbuzzjs'] }
})
