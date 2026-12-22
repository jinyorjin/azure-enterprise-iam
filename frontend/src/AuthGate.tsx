import { ApiClient } from './ApiData'
import { useEffect, useState, type ReactNode } from 'react'
import type { AccountInfo, PublicClientApplication } from '@azure/msal-browser'
import App, { Brand } from './App'
import { configurationError, startAuthentication, validAccount } from './auth'

function Login({ children }: { children: ReactNode }) {
  return <main className="login">
    <section className="panel">
      <Brand/>
      <div className="intro">
        <h1>Employee portal</h1>
        {children}
      </div>
    </section>
  </main>
}

function MicrosoftLogin() {
  const [client, setClient] = useState<PublicClientApplication>()
  const [account, setAccount] = useState<AccountInfo | null>(null)
  const [status, setStatus] = useState('Checking your session…')
  const [error, setError] = useState('')
  const [logoutFailed, setLogoutFailed] = useState(false)

  useEffect(() => {
    let mounted = true
    startAuthentication().then(instance => {
      if (!mounted) return
      setClient(instance)
      setAccount(instance.getActiveAccount())
      setStatus('')
    }).catch(() => {
      if (!mounted) return
      setStatus('')
      setError('Sign-in failed. Check that your organization assigned you to Haru Employee Portal and that your browser allows session storage.')
    })
    return () => { mounted = false }
  }, [])

  useEffect(() => {
    if (!account || !client || logoutFailed || status) return
    function checkSession() {
      if (account && (!validAccount(account) || client?.getActiveAccount()?.homeAccountId !== account.homeAccountId)) {
        client?.setActiveAccount(null)
        setAccount(null)
        setError('Your session expired. Sign in again.')
      }
    }
    const timer = window.setTimeout(checkSession, (account.idTokenClaims?.exp ?? 0) * 1000 - Date.now() + 100)
    document.addEventListener('visibilitychange', checkSession)
    window.addEventListener('pageshow', checkSession)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', checkSession)
      window.removeEventListener('pageshow', checkSession)
    }
  }, [account, client, logoutFailed, status])

  async function redirect() {
    if (!client) return
    setError('')
    setStatus(account ? 'Signing out…' : 'Opening Microsoft sign-in…')
    try {
      if (account) {
        client.setActiveAccount(null)
        await client.logoutRedirect({ account })
      } else {
        await client.loginRedirect({ state: location.pathname, scopes: ['openid', 'profile', 'email'] })
      }
    } catch {
      setStatus('')
      setLogoutFailed(!!account)
      setError(account
        ? 'Microsoft sign-out did not finish. Retry before leaving this device.'
        : 'Could not open Microsoft sign-in. Check your connection and try again.')
    }
  }

  if (status) return <Login><p role="status">{status}</p></Login>
  if (client && account && !logoutFailed) {
    return <ApiClient.Provider value={client}><App user={account} onSignOut={redirect}/></ApiClient.Provider>
  }
  return <Login>
    {error && <p role="alert">{error}</p>}
    {client
      ? <button className="button" onClick={redirect}>{logoutFailed ? 'Retry sign-out' : 'Sign in with Microsoft'}</button>
      : <button className="button" onClick={() => location.replace(location.origin)}>Try again</button>}
    {!logoutFailed && <DemoLink/>}
  </Login>
}

function DemoLink() {
  return <><a className="button demo-link" href="/demo">Explore the demo</a>
    <small>Sample data only. No sign-in required.</small></>
}

export default function AuthGate() {
  const error = configurationError()
  return error ? <Login><p role="alert">{error}</p><DemoLink/></Login> : <MicrosoftLogin/>
}
