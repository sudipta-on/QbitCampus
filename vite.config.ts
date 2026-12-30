import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { SITE } from './site.config.ts'

/** The sites that notebooks show pictures from. Pictures from anywhere else are blocked */
function pictureSites(): string[] {
  const folder = new URL('public/notebooks/', import.meta.url)
  const found = readdirSync(folder).filter((name) => name.endsWith('.ipynb')).flatMap((name) => {
    const cells: { source: string | string[] }[] = JSON.parse(readFileSync(new URL(name, folder), 'utf8')).cells
    const text = cells.map((c) => [c.source].flat().join('')).join('\n')
    return [...text.matchAll(/(?:src\s*=\s*["']?|!\[[^\]]*\]\(\s*<?)(https:\/\/[\w.-]+)/gi)].map((m) => m[1].toLowerCase())
  })
  return [...new Set(found)].sort()
}

/**
 * Content security policy for the built site. GitHub Pages can't send headers, so it
 * goes in a <meta>. Scripts may only come from this site, plus the inline ones in
 * index.html, which are listed by hash. Left out in dev, where Vite injects its own.
 */
function contentSecurityPolicy(): Plugin {
  return {
    name: 'content-security-policy',
    apply: 'build',
    configResolved({ env, logger }) {
      if (!env.VITE_WEB3FORMS_KEY) logger.warn('VITE_WEB3FORMS_KEY is not set, so the contact form will not be able to send.')
    },
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const hashes = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)]
          .map(([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`)
        const policy = [
          "default-src 'self'",
          `script-src 'self' ${hashes.join(' ')}`,
          "style-src 'self' 'unsafe-inline'", // React, KaTeX and three set inline styles
          `img-src 'self' data: blob: ${pictureSites().join(' ')}`.trim(),
          "font-src 'self' data:",
          "connect-src 'self' blob: data: https://api.web3forms.com", // the contact form sends its message there
          "worker-src 'self' blob:",
          "script-src-attr 'none'",
          "media-src 'none'",
          "object-src 'none'",
          "frame-src 'none'",
          "base-uri 'self'",
          "form-action 'none'",
        ].join('; ')
        return html.replace('<meta charset="UTF-8" />', `$&\n  <meta http-equiv="Content-Security-Policy" content="${policy}" />`)
      },
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  // The folder the site is served from, taken from its address in site.config.ts
  base: new URL(SITE).pathname,
  // site.config.ts is also read in the browser, where there is no process
  define: { 'process.env.SITE_URL': JSON.stringify(SITE) },

  plugins: [react(), tailwindcss(), contentSecurityPolicy()],
  // Allow Vite dev-server to serve files from src/ (needed for notebook images)
  server: {
    fs: {
      allow: ['..'],
    },
  },
  // Treat PNG/JPG/SVG inside src/ as importable assets
  assetsInclude: ['**/*.png', '**/*.jpg', '**/*.jpeg', '**/*.svg', '**/*.gif'],
  optimizeDeps: {
    include: ['react', 'react-dom'],
  },
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
})
