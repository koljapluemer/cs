import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { site } from './src/model.ts'

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Fills the {{...}} values in index.html from site.json. Without a url, the lines that need one are left out. */
const siteHtml = (): Plugin => ({
  name: 'site-html',
  transformIndexHtml: (html) => html
    .split('\n').filter((line) => site.url || !line.includes('{{url}}')).join('\n')
    .replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
      const value = (site as Record<string, unknown>)[key]
      if (typeof value !== 'string') throw new Error(`index.html asks for {{${key}}}, which site.json doesn't have as text`)
      return escape(value)
    }),
})

// Relative base, so the site works from any path on a static host.
export default defineConfig({ plugins: [react(), tailwindcss(), siteHtml()], base: './' })
