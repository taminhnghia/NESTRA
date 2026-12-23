import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  const pkg = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, 'package.json'), 'utf8')) as { version: string };
  const commitSha = (process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || 'local').slice(0, 7);
  const buildTime = new Date().toISOString();
  const buildStamp = buildTime.replace(/[-:TZ.]/g, '').slice(0, 14);
  const basePath = process.env.VITE_BASE_PATH || '/';
  const buildMeta = {
    version: `${pkg.version}-demo`,
    buildId: `${pkg.version}-demo-${commitSha}-${buildStamp}`,
    commitSha,
    buildTime,
    dataMode: 'DEMO_LOCAL',
    deploymentProfile: 'DEMO',
  };

  return {
    base: basePath,
    define: {
      __NESTRA_BUILD_META__: JSON.stringify(buildMeta),
      'import.meta.env.VITE_DEPLOYMENT_PROFILE': JSON.stringify('DEMO'),
      'import.meta.env.VITE_DATA_MODE': JSON.stringify('DEMO_LOCAL'),
      'import.meta.env.VITE_APP_ENV': JSON.stringify('BETA'),
      'import.meta.env.VITE_COMMERCIAL_MODE': JSON.stringify('DISABLED'),
      'import.meta.env.VITE_PAYMENT_MODE': JSON.stringify('DISABLED'),
      'import.meta.env.VITE_ALLOW_INDEXING': JSON.stringify('false'),
    },
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'copy-unbundled-src-assets-demo',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
          const distSw = path.resolve(distDir, 'sw.js');
          if (fs.existsSync(distSw)) {
            const rawSw = fs.readFileSync(distSw, 'utf8');
            fs.writeFileSync(distSw, rawSw.replace(/__NESTRA_BUILD_ID__/g, buildMeta.buildId), 'utf8');
          }
          const distPromptArtifacts = path.resolve(distDir, 'assets/aistudio');
          if (fs.existsSync(distPromptArtifacts)) {
            fs.rmSync(distPromptArtifacts, { recursive: true, force: true });
          }
        },
      },
    ],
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
      port: 3001,
      strictPort: false,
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
