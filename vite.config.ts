import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The port is fixed because LocalStorage belongs to one exact address.
  // A different port would look like an empty app.
  server: { port: 5264, strictPort: true },
  preview: { port: 5264, strictPort: true },
})
