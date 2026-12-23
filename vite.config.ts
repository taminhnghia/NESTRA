import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  const pkg = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, 'package.json'), 'utf8')) as { version: string };
  const commitSha = (process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || 'local').slice(0, 7);
  const buildTime = new Date().toISOString();
  const buildStamp = buildTime.replace(/[-:TZ.]/g, '').slice(0, 14);
  const buildMeta = {
    version: pkg.version,
    buildId: `${pkg.version}-${commitSha}-${buildStamp}`,
    commitSha,
    buildTime,
    dataMode: (process.env.VITE_DATA_MODE || 'DEMO_LOCAL').toUpperCase(),
  };

  return {
    define: {
      __NESTRA_BUILD_META__: JSON.stringify(buildMeta),
    },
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
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          // Stamp unique build-specific cache version into dist/sw.js (deployment A -> B safety)
          const distSw = path.resolve(distDir, 'sw.js');
          if (fs.existsSync(distSw)) {
            const rawSw = fs.readFileSync(distSw, 'utf8');
            fs.writeFileSync(distSw, rawSw.replace(/__NESTRA_BUILD_ID__/g, buildMeta.buildId), 'utf8');
          }
          // Guarantee internal AI Studio prompt attachments are never published in production dist/
          const distPromptArtifacts = path.resolve(distDir, 'assets/aistudio');
          if (fs.existsSync(distPromptArtifacts)) {
            fs.rmSync(distPromptArtifacts, {recursive: true, force: true});
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
      exclude: ['maplibre-gl'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    build: {
      chunkSizeWarningLimit: 500,
      rollupOptions: {
        output: {
          manualChunks(id: string): string | undefined {
            if (!id.includes('node_modules')) {
              return undefined;
            }
            if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/scheduler/')) {
              return 'vendor-react';
            }
            if (id.includes('/lucide-react/')) {
              return 'vendor-icons';
            }
            if (id.includes('/maplibre-gl/')) {
              return 'vendor-maplibre';
            }
            if (id.includes('/leaflet/')) {
              return 'vendor-leaflet';
            }
            if (id.includes('/firebase/') || id.includes('/@firebase/')) {
              return 'vendor-firebase';
            }
            return undefined;
          },
        },
      },
    },
  };
});
