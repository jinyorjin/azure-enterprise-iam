import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

function checkAzureSettings(env: Record<string, string>) {
  for (const key of ['VITE_ENTRA_REDIRECT_URI', 'VITE_API_ORIGIN']) {
    const url = new URL(env[key])
    if (url.protocol !== 'https:' || url.origin !== env[key] ||
        ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
      throw new Error(key + ' must be an HTTPS origin without a path or trailing slash')
    }
  }
  const guid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i
  const apiId = /^api:\/\/([^/]+)\/access_as_user$/.exec(env.VITE_API_SCOPE)?.[1]
  if (!guid.test(env.VITE_ENTRA_CLIENT_ID) || !guid.test(env.VITE_ENTRA_TENANT_ID) ||
      !apiId || !guid.test(apiId) || apiId.toLowerCase() === env.VITE_ENTRA_CLIENT_ID.toLowerCase()) {
    throw new Error('Check tenant ID, portal client ID and delegated API scope')
  }
}

export default defineConfig(({ mode }) => {
  if (mode === 'azure') checkAzureSettings(loadEnv(mode, '.'))
  return {
    plugins: [react()],
    server: { port: 5173, strictPort: true },
  }
})
