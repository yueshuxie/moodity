import { defineConfig, loadEnv } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiProxyTarget = env.VITE_DEV_PROXY_TARGET || 'http://emotion_music_api:3000';

  return {
    plugins: [
      // The React and Tailwind plugins are both required for Make, even if
      // Tailwind is not being actively used – do not remove them
      react(),
      tailwindcss(),
    ],
    resolve: {
      alias: {
        // Alias @ to the src directory
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      host: '0.0.0.0',
      proxy: {
        '/api': {
          target: apiProxyTarget,
          changeOrigin: true,
        },
      },
    },

    // File types to support raw imports. Never add .css, .tsx, or .ts files to this.
    assetsInclude: ['**/*.svg', '**/*.csv'],
    build: {
      rollupOptions: {
        output: {
          manualChunks: (id) => {
            const normalizedId = id.replace(/\\/g, "/");
            if (!normalizedId.includes('/node_modules/')) {
              return undefined;
            }

            const modulesPath = normalizedId.split('/node_modules/')[1] || '';
            const segs = modulesPath.split('/');
            const packageName = segs[0]?.startsWith('@')
              ? `${segs[0]}_${segs[1]}`
              : segs[0];

            if (!packageName) {
              return undefined;
            }

            if (packageName === 'react' || packageName === 'react-dom' || packageName === 'react-router') {
              return 'vendor-react';
            }

            if (packageName === 'motion' || packageName === 'motion/react' || packageName === 'lucide-react') {
              return 'vendor-motion';
            }

            if (packageName.startsWith('qrcode') || packageName === 'sonner' || packageName === 'next-themes') {
              return `vendor-${packageName}`;
            }

            return `vendor-${packageName}`;
          },
        },
      },
    },
  };
})
