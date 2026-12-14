import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Relative base, so the site works from any path on a static host.
export default defineConfig({ plugins: [react(), tailwindcss()], base: './' })
