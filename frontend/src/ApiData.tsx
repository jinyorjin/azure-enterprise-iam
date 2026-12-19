import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { PublicClientApplication } from '@azure/msal-browser'

const origin = import.meta.env.VITE_API_ORIGIN?.trim()
export const apiScope = import.meta.env.VITE_API_SCOPE?.trim()
export const ApiClient = createContext<PublicClientApplication | null>(null)

export type Profile = {
  name?: string
  username?: string
  email?: string
  announcements: [string, string, string][]
}
export type DepartmentData = { items: string[][] }

type Failure = 'interactive' | 'unauthorized' | 'forbidden' | 'offline' | 'configuration' | 'authentication'
const messages = {
  interactive: 'Microsoft needs you to confirm access to the employee API.',
  unauthorized: 'The API could not verify your session. Sign in again.',
  forbidden: '403 Access Denied',
  offline: 'Could not load employee data. Check that the API is running.',
  configuration: 'The employee API address or scope is not configured correctly.',
  authentication: 'Could not obtain access to the employee API. Check your account assignment and permissions.',
}

function configured() {
  try {
    const url = new URL(origin)
    return url.origin === origin && (url.protocol === 'https:' ||
      ['localhost', '127.0.0.1'].includes(url.hostname)) &&
      /^api:\/\/[a-f0-9-]{36}\/access_as_user$/i.test(apiScope)
  } catch { return false }
}

export function ApiData<T>({ path, children }: { path: string, children: (data: T) => ReactNode }) {
  const client = useContext(ApiClient)
  const [data, setData] = useState<T>()
  const [failure, setFailure] = useState<Failure>()
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    async function load() {
      if (!configured()) return setFailure('configuration')
      const account = client?.getActiveAccount()
      if (!account || !client) return setFailure('authentication')
      let token: string
      try {
        const result = await client.acquireTokenSilent({ account, scopes: [apiScope], forceRefresh: retry > 0 })
        if (!result.accessToken || result.account?.homeAccountId !== account.homeAccountId) {
          throw new Error('No matching account')
        }
        token = result.accessToken
      } catch (error) {
        if (signal.aborted) return
        const { InteractionRequiredAuthError } = await import('@azure/msal-browser')
        if (!signal.aborted) setFailure(error instanceof InteractionRequiredAuthError ? 'interactive' : 'authentication')
        return
      }
      if (signal.aborted) return
      try {
        const response = await fetch(origin + '/api' + path, {
          headers: { Authorization: 'Bearer ' + token },
          signal, cache: 'no-store', credentials: 'omit', redirect: 'error',
        })
        if (signal.aborted) return
        if (response.status === 401) return setFailure('unauthorized')
        if (response.status === 403) return setFailure('forbidden')
        if (!response.ok) throw new Error('API unavailable')
        const body = await response.json()
        if (!signal.aborted) setData(body)
      } catch {
        if (!signal.aborted) setFailure('offline')
      }
    }
    void load()
    return () => controller.abort()
  }, [client, path, retry])

  async function recover() {
    setFailure(undefined)
    if (client && (failure === 'interactive' || failure === 'unauthorized')) {
      try {
        await client.acquireTokenRedirect({
          scopes: [apiScope], account: client.getActiveAccount() ?? undefined,
          state: location.pathname,
          ...(failure === 'unauthorized' ? { prompt: 'login' } : {}),
        })
      } catch { setFailure('authentication') }
    } else {
      setRetry(value => value + 1)
    }
  }

  if (failure) return <section className="api-error" role="alert">
    <h2>{messages[failure]}</h2>
    {failure === 'forbidden'
      ? <p>Your API permissions do not allow access to this resource.</p>
      : <button className="button" onClick={recover}>
          {failure === 'interactive' || failure === 'unauthorized' ? 'Continue with Microsoft' : 'Retry'}
        </button>}
  </section>
  if (!data) return <p role="status">Loading employee data…</p>
  return children(data)
}
