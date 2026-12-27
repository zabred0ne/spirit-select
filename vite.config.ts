import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Automatically injects a `<link rel="preload" as="font" type="font/woff2" crossorigin>`
 * for the hashed TSpirit Work 26 display font in production builds, eliminating the
 * HTML -> CSS -> Font network waterfall for Hero LCP.
 */
function preloadBrandFont(): Plugin {
  return {
    name: 'preload-brand-font',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const bundle = ctx.bundle;
        if (!bundle) return [];
        const fontFile = Object.keys(bundle).find(
          (file) =>
            file.includes('tspirit-work-26') && file.endsWith('.woff2')
        );
        if (!fontFile) return [];
        return [
          {
            tag: 'link',
            attrs: {
              rel: 'preload',
              href: `./${fontFile}`,
              as: 'font',
              type: 'font/woff2',
              crossorigin: '',
            },
            injectTo: 'head-prepend',
          },
        ];
      },
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), preloadBrandFont()],
  esbuild: {
    legalComments: 'none',
  },
});
