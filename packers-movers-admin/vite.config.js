import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

const appRoot = fileURLToPath(new URL('.', import.meta.url))
const sharedRoot = fileURLToPath(new URL('../shared', import.meta.url))
const reactRoot = fileURLToPath(new URL('./node_modules/react', import.meta.url))
const reactDomRoot = fileURLToPath(new URL('./node_modules/react-dom', import.meta.url))
const lucideRoot = fileURLToPath(new URL('./node_modules/lucide-react', import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  define: {
    'import.meta.env.VITE_ADMIN_APP': JSON.stringify('true'),
  },
  resolve: {
    alias: [
      { find: '@shared', replacement: sharedRoot },
      {
        find: 'react/jsx-runtime',
        replacement: `${reactRoot}/jsx-runtime.js`,
      },
      {
        find: 'react/jsx-dev-runtime',
        replacement: `${reactRoot}/jsx-dev-runtime.js`,
      },
      {
        find: 'react-dom/client',
        replacement: `${reactDomRoot}/client.js`,
      },
      { find: 'react-dom', replacement: `${reactDomRoot}/index.js` },
      { find: 'react', replacement: `${reactRoot}/index.js` },
      { find: 'lucide-react', replacement: lucideRoot },
    ],
  },
  server: {
    port: 5174,
    strictPort: true,
    fs: {
      allow: [appRoot, sharedRoot],
    },
  },
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react()],
})
