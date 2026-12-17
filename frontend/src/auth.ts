import type { Configuration } from '@azure/msal-browser'

// Intentionally unused in demo mode. No MSAL client or network calls on startup.
export function getMsalConfig(): Configuration {
  const clientId = import.meta.env.VITE_ENTRA_CLIENT_ID
  const tenantId = import.meta.env.VITE_ENTRA_TENANT_ID
  if (!clientId || !tenantId) throw new Error('Missing Entra client or tenant ID')

  return {
    auth: {
      clientId,
      authority: 'https://login.microsoftonline.com/' + tenantId,
      redirectUri: window.location.origin,
    },
    cache: { cacheLocation: 'sessionStorage' },
  }
}
