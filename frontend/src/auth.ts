import type { AccountInfo } from '@azure/msal-browser'

const clientId = import.meta.env.VITE_ENTRA_CLIENT_ID?.trim()
const tenantId = import.meta.env.VITE_ENTRA_TENANT_ID?.trim().toLowerCase()
const redirectUri = import.meta.env.VITE_ENTRA_REDIRECT_URI?.trim()
const guid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i

export function configurationError() {
  if (!guid.test(clientId ?? '') || !guid.test(tenantId ?? '') || !redirectUri) {
    return 'Microsoft sign-in requires a client ID, tenant ID and redirect URI.'
  }
  if (redirectUri.replace(/\/$/, '') !== location.origin ||
      (location.protocol !== 'https:' && location.hostname !== 'localhost')) {
    return 'Open the portal at its registered redirect address to sign in.'
  }
}

export async function startAuthentication() {
  const { PublicClientApplication, ProtocolMode } = await import('@azure/msal-browser')
  const client = new PublicClientApplication({
    auth: {
      clientId,
      authority: 'https://login.microsoftonline.com/' + tenantId,
      redirectUri,
      postLogoutRedirectUri: redirectUri,
    },
    system: { protocolMode: ProtocolMode.AAD },
    cache: { cacheLocation: 'sessionStorage' },
  })
  await client.initialize()
  const response = await client.handleRedirectPromise({ navigateToLoginRequestUrl: false })
  const account = response?.account ?? client.getActiveAccount()
  if (account && !validAccount(account)) {
    client.setActiveAccount(null)
    if (response) throw new Error('Invalid tenant or expired sign-in')
  } else if (account) {
    client.setActiveAccount(account)
    if (response) {
      // MSAL returns the app state after validating the redirect. Only restore local paths.
      const path = response.state
      const destination = path?.startsWith('/') && !path.startsWith('//') && !path.includes('\\')
        ? path : '/'
      history.replaceState(null, '', location.origin + destination)
    }
  }
  return client
}

export function validAccount(account: AccountInfo) {
  const claims = account.idTokenClaims
  return account.tenantId.toLowerCase() === tenantId &&
    claims?.tid?.toLowerCase() === tenantId &&
    claims?.aud?.toLowerCase() === clientId.toLowerCase() &&
    typeof claims?.exp === 'number' && claims.exp * 1000 > Date.now()
}
