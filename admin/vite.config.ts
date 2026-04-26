import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const devPort = Number(env.VITE_DEV_PORT || 3050)
  const hmrHost = env.VITE_DEV_HMR_HOST
  const hmrPort = Number(env.VITE_DEV_HMR_PORT || devPort)
  const apiProxyTarget = env.VITE_DEV_PROXY_TARGET || 'http://emotion_music_api:3000'

  return {
    plugins: [react()],
    server: {
      port: devPort,
      host: '0.0.0.0',
      hmr: hmrHost
        ? {
            host: hmrHost,
            port: hmrPort,
          }
        : undefined,
      proxy: {
        '/api': {
          target: apiProxyTarget,
          changeOrigin: true,
        },
      },
    },
  }
})
