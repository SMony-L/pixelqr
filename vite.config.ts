import { defineConfig, type Plugin } from 'vite';
import { buildCsp, headersFile } from './src/security/csp.ts';

/** Ship the strict CSP in the HTML itself (works on any static host) and emit a `_headers` file for hosts that read one. */
function securityHeaders(): Plugin {
  return {
    name: 'pixelcode-security-headers',
    apply: 'build',
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: buildCsp({ forMeta: true }) },
          injectTo: 'head-prepend',
        },
      ];
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: '_headers', source: headersFile() });
    },
  };
}

export default defineConfig({
  // Relative URLs let the same build run at a domain root, under a GitHub Pages project path (/name/) or on a custom domain.
  base: './',
  plugins: [securityHeaders()],
  server: { port: 5180, strictPort: false },
  preview: { port: 4180 },
  build: {
    target: 'es2022',
    sourcemap: false,
    // No data: URIs. The CSP does not allow them, and they would hide assets from caching.
    assetsInlineLimit: 0,
    // The preload polyfill is an inline script, which the CSP forbids.
    modulePreload: { polyfill: false },
  },
});
