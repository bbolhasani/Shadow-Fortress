import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Inlines built JS, CSS, and the Kenney tilemap sprite sheet as a base64
      // data URI directly into dist/index.html so opening index.html directly
      // via file:// runs the entire game standalone with zero external assets.
      {
        name: 'inline-standalone-html',
        apply: 'build',
        enforce: 'post',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const htmlPath = path.resolve(distDir, 'index.html');
          if (!fs.existsSync(htmlPath)) {
            return;
          }

          const tilemapPath = path.resolve(__dirname, 'public/assets/aistudio/tilemap_5653222a.png');
          const tilemapDataUri = fs.existsSync(tilemapPath)
            ? `data:image/png;base64,${fs.readFileSync(tilemapPath).toString('base64')}`
            : null;

          let html = fs.readFileSync(htmlPath, 'utf-8');

          // Inline linked stylesheets
          html = html.replace(
            /<link\s+[^>]*rel="stylesheet"[^>]*href="([^"]+\.css)"[^>]*>/g,
            (match, href: string) => {
              if (/^https?:\/\//i.test(href)) {
                return match;
              }
              const cssFile = path.resolve(distDir, href.replace(/^\.\//, ''));
              if (!fs.existsSync(cssFile)) {
                return match;
              }
              let css = fs.readFileSync(cssFile, 'utf-8');
              if (tilemapDataUri) {
                css = css.replace(/\/assets\/aistudio\/tilemap_5653222a\.png/g, () => tilemapDataUri);
              }
              return `<style>${css}</style>`;
            }
          );

          // Inline module scripts
          html = html.replace(
            /<script\s+[^>]*type="module"[^>]*src="([^"]+\.js)"[^>]*><\/script>/g,
            (match, src: string) => {
              if (/^https?:\/\//i.test(src)) {
                return match;
              }
              const jsFile = path.resolve(distDir, src.replace(/^\.\//, ''));
              if (!fs.existsSync(jsFile)) {
                return match;
              }
              let js = fs.readFileSync(jsFile, 'utf-8');
              if (tilemapDataUri) {
                js = js.replace(/\/assets\/aistudio\/tilemap_5653222a\.png/g, () => tilemapDataUri);
              }
              js = js.replace(/<\/script/gi, '<\\/script');
              return `<script type="module">${js}</script>`;
            }
          );

          // Drop any leftover modulepreload hints that point to local files
          html = html.replace(/<link\s+[^>]*rel="modulepreload"[^>]*>/g, '');

          fs.writeFileSync(htmlPath, html, 'utf-8');
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
