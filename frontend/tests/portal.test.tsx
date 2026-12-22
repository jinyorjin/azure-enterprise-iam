import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { ApiClient } from '../src/ApiData'
import type { PublicClientApplication } from '@azure/msal-browser'
import App from '../src/App'

vi.hoisted(() => {
  vi.stubEnv('VITE_API_ORIGIN', 'http://127.0.0.1:3001')
  vi.stubEnv('VITE_API_SCOPE', 'api://33333333-3333-4333-8333-333333333333/access_as_user')
})

const ids = {
  client: '11111111-1111-4111-8111-111111111111',
  tenant: '22222222-2222-4222-8222-222222222222',
}
const client = {
  acquireTokenSilent: vi.fn(),
  acquireTokenRedirect: vi.fn(),
  initialize: vi.fn(),
  handleRedirectPromise: vi.fn(),
  getActiveAccount: vi.fn(),
  setActiveAccount: vi.fn(),
  loginRedirect: vi.fn(),
  logoutRedirect: vi.fn(),
}

vi.mock('@azure/msal-browser', () => ({
  InteractionRequiredAuthError: class extends Error {},
  ProtocolMode: { AAD: 'AAD' },
  PublicClientApplication: class { constructor() { return client } },
}))

function identity(roles: string[] = []) {
  return {
    homeAccountId: 'synthetic',
    tenantId: ids.tenant,
    name: 'Test User',
    username: 'user@example.test',
    idTokenClaims: {
      tid: ids.tenant, aud: ids.client, exp: Math.floor(Date.now()/1000) + 3600,
      email: 'mail@example.test', roles,
    },
  }
}

beforeEach(() => {
  history.replaceState(null, '', '/')
  vi.stubGlobal('scrollTo', vi.fn())
  vi.stubEnv('VITE_ENTRA_CLIENT_ID', ids.client)
  vi.stubEnv('VITE_ENTRA_TENANT_ID', ids.tenant)
  vi.stubEnv('VITE_ENTRA_REDIRECT_URI', location.origin)
  client.acquireTokenSilent.mockResolvedValue({ accessToken: 'test-access', account: identity() })
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const page = Object.keys(details).find(key => url.endsWith('/' + key.toLowerCase()))
    return Response.json(page
      ? { items: [[details[page as keyof typeof details], 'Example']] }
      : { announcements: [['IT', 'New laptops are available', 'Testing'], ['HR', 'Annual leave planning', 'Testing']] })
  }))
  client.getActiveAccount.mockReturnValue(null)
  client.handleRedirectPromise.mockResolvedValue(null)
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.resetAllMocks()
})

function renderAccount(user: ReturnType<typeof identity>) {
  client.getActiveAccount.mockReturnValue(user)
  render(<ApiClient.Provider value={client as unknown as PublicClientApplication}>
    <App user={user} onSignOut={vi.fn()}/>
  </ApiClient.Provider>)
}

function navigate(page: string) {
  act(() => {
    history.replaceState(null, '', page === 'Dashboard' ? '/' : '/' + page.toLowerCase())
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
}

const cases: [string[], string[]][] = [
  [['IT.Access', 'Portal.Admin'], ['IT', 'Admin']],
  [['IT.Access'], ['IT']],
  [['HR.Access'], ['HR']],
  [['Finance.Access'], ['Finance']],
  [['Portal.Admin'], ['Admin']],
  [[], []],
  [['it.access', 'Admin', 'other'], []],
  [['HR.Access', 'Finance.Access', 'HR.Access'], ['HR', 'Finance']],
]
const details = { IT: 'Assigned device', HR: 'Annual leave', Finance: 'Pay cycle', Admin: 'Access requests' }

describe('Department access', () => {
  it.each(cases)('enforces %j on links, cards and direct routes', async (roles, expected) => {
    renderAccount(identity(roles))
    for (const page of Object.keys(details)) {
      expect(document.querySelectorAll('a[href="/' + page.toLowerCase() + '"]')).toHaveLength(expected.includes(page) ? 2 : 0)
    }
    for (const [page, detail] of Object.entries(details)) {
      navigate(page)
      const allowed = expected.includes(page)
      expect(screen.getByRole('heading', { name: allowed ? page : '403 Access Denied' })).toBeTruthy()
      if (allowed) expect(await screen.findByText(detail)).toBeTruthy()
      else expect(screen.queryByText(detail)).toBeNull()
    }
  })
  it.each([undefined, null, 'IT.Access', { role: 'IT.Access' }])('denies invalid claims %j', roles => {
    navigate('IT')
    const user = identity()
    Object.assign(user.idTokenClaims, { roles })
    renderAccount(user)
    expect(screen.getByText('403 Access Denied')).toBeTruthy()
    navigate('Dashboard')
    expect(screen.getByText('No departments are assigned to your account.')).toBeTruthy()
    expect(screen.queryByText('New laptops are available')).toBeNull()
  })
  it('uses the account name, email, username and initials without needing roles', async () => {
    navigate('Profile')
    renderAccount(identity())
    await screen.findByText('mail@example.test')
    for (const text of ['Test User', 'TU', 'mail@example.test', 'user@example.test']) {
      expect(screen.getAllByText(text).length).toBeGreaterThan(0)
    }
  })
})

async function mountGate() {
  const { default: AuthGate } = await import('../src/AuthGate')
  render(<AuthGate/>)
}

it('protects deep links and starts Microsoft sign-in', async () => {
  navigate('Admin')
  await mountGate()
  fireEvent.click(await screen.findByText('Sign in with Microsoft'))
  expect(client.loginRedirect).toHaveBeenCalledOnce()
  expect(screen.queryByRole('navigation')).toBeNull()
})

it.each(['tid', 'aud', 'exp'] as const)('rejects an invalid %s claim', async key => {
  const account = identity(['IT.Access'])
  Object.assign(account.idTokenClaims, { [key]: key === 'exp' ? 1 : 'invalid' })
  client.handleRedirectPromise.mockResolvedValue({ account })
  await mountGate()
  expect(await screen.findByRole('alert')).toBeTruthy()
  expect(screen.queryByRole('navigation')).toBeNull()
})

it('hides the portal and clears the active account on logout', async () => {
  const account = identity(['HR.Access'])
  client.getActiveAccount.mockReturnValue(account)
  await mountGate()
  fireEvent.click(await screen.findByText('Sign out'))
  expect(client.setActiveAccount).toHaveBeenLastCalledWith(null)
  expect(client.logoutRedirect).toHaveBeenCalledWith({ account })
  expect(screen.queryByRole('navigation')).toBeNull()
})

it('locks a resumed tab when the active account disappears', async () => {
  client.getActiveAccount.mockReturnValue(identity(['Finance.Access']))
  await mountGate()
  await screen.findByText('Sign out')
  client.getActiveAccount.mockReturnValue(null)
  fireEvent(window, new Event('pageshow'))
  await waitFor(() => expect(screen.queryByRole('navigation')).toBeNull())
})

describe('Browser URLs with an active Microsoft session', () => {
  it.each([
    ['/hr', '403 Access Denied'],
    ['/finance', '403 Access Denied'],
    ['/it', 'IT'],
    ['/admin', 'Admin'],
    ['/profile', 'Profile'],
    ['/unknown', '404 Not Found'],
    ['/hr/other', '404 Not Found'],
  ])('checks %s on direct entry and remount', async (path, heading) => {
    history.replaceState(null, '', path)
    client.getActiveAccount.mockReturnValue(identity(['IT.Access', 'Portal.Admin']))
    for (let i = 0; i < 2; i++) {
      await mountGate()
      expect(await screen.findByRole('heading', { name: heading })).toBeTruthy()
      expect(location.pathname).toBe(path)
      expect(screen.queryByText('Annual leave')).toBeNull()
      expect(screen.queryByText('Pay cycle')).toBeNull()
      cleanup()
    }
  })

  it('filters announcements and applies authorization on back and forward', async () => {
    history.replaceState(null, '', '/hr')
    renderAccount(identity(['IT.Access']))
    fireEvent.click(screen.getByText('Return to dashboard'))
    expect(location.pathname).toBe('/')
    expect(await screen.findByText('New laptops are available')).toBeTruthy()
    expect(screen.queryByText('Annual leave planning')).toBeNull()
    expect(screen.queryByText('Monthly expense reminder')).toBeNull()
    history.back()
    expect(await screen.findByText('403 Access Denied')).toBeTruthy()
    expect(location.pathname).toBe('/hr')
    history.forward()
    expect(await screen.findByText('New laptops are available')).toBeTruthy()
    expect(location.pathname).toBe('/')
  })

  it('passes a signed-out deep link to MSAL as application state', async () => {
    history.replaceState(null, '', '/hr')
    await mountGate()
    fireEvent.click(await screen.findByText('Sign in with Microsoft'))
    expect(client.loginRedirect).toHaveBeenCalledWith(expect.objectContaining({ state: '/hr' }))
  })

  it.each([
    ['/hr', '403 Access Denied'],
    ['/it', 'IT'],
    ['//external.example', 'Welcome back, Test'],
  ])('checks the returned MSAL path %s before showing content', async (state, heading) => {
    const account = identity(['IT.Access'])
    client.handleRedirectPromise.mockResolvedValue({ account, state })
    client.getActiveAccount.mockReturnValue(account)
    await mountGate()
    expect(await screen.findByRole('heading', { name: heading })).toBeTruthy()
    expect(screen.queryByText('Annual leave')).toBeNull()
  })
})

it('sends only a scoped API access token as a bearer credential', async () => {
  navigate('IT')
  renderAccount(identity(['IT.Access']))
  await screen.findByText('Assigned device')
  expect(client.acquireTokenSilent).toHaveBeenCalledWith(expect.objectContaining({
    scopes: ['api://33333333-3333-4333-8333-333333333333/access_as_user'],
  }))
  expect(fetch).toHaveBeenCalledWith('http://127.0.0.1:3001/api/it', expect.objectContaining({
    headers: { Authorization: 'Bearer test-access' }, redirect: 'error',
  }))
})

it.each([401, 403])('handles API %i without rendering protected data', async status => {
  vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status }))
  navigate('IT')
  renderAccount(identity(['IT.Access']))
  expect((await screen.findByRole('alert')).textContent).toContain(status === 401 ? 'verify your session' : '403 Access Denied')
  expect(screen.queryByText('Assigned device')).toBeNull()
  expect(client.acquireTokenRedirect).not.toHaveBeenCalled()
})

it('offers an explicit Microsoft redirect when silent acquisition requires interaction', async () => {
  const { InteractionRequiredAuthError } = await import('@azure/msal-browser')
  client.acquireTokenSilent.mockRejectedValueOnce(new InteractionRequiredAuthError('interaction_required', 'Sign-in required'))
  navigate('IT')
  renderAccount(identity(['IT.Access']))
  fireEvent.click(await screen.findByText('Continue with Microsoft'))
  expect(client.acquireTokenRedirect).toHaveBeenCalledWith(expect.objectContaining({ state: '/it' }))
  expect(fetch).not.toHaveBeenCalled()
})

describe('public sample portal', () => {
  it.each([
    ['/demo', 'Welcome back, Jamie'],
    ['/demo/profile', 'Full name'],
    ['/demo/it', 'Haru Laptop 042'],
    ['/demo/hr', 'Graduate analyst'],
    ['/demo/finance', 'Airport transfer'],
    ['/demo/admin', '3 of 4'],
    ['/demo/unknown', '404 Not Found'],
  ])('isolates %s from Microsoft and the API', async (path, text) => {
    history.replaceState(null, '', path)
    client.getActiveAccount.mockReturnValue(identity(['Portal.Admin']))
    const { default: Entry } = await import('../src/Entry')
    render(<Entry/>)
    expect(screen.getByText(text)).toBeTruthy()
    expect(screen.getByText('Exit demo').getAttribute('href')).toBe('/')
    expect(screen.getByText(/Sample data only/)).toBeTruthy()
    expect(screen.queryByText('Test User')).toBeNull()
    for (const link of screen.getByRole('navigation').querySelectorAll('a')) {
      expect(link.pathname).toMatch(/^\/demo(\/|$)/)
    }
    expect(client.initialize).not.toHaveBeenCalled()
    expect(client.getActiveAccount).not.toHaveBeenCalled()
    expect(client.acquireTokenSilent).not.toHaveBeenCalled()
    expect(fetch).not.toHaveBeenCalled()
  })

  it.each(['/admin?demo=true', '/hr', '/demo-admin', '/profile#demo'])('keeps %s protected', async path => {
    history.replaceState(null, '', path)
    const { default: Entry } = await import('../src/Entry')
    render(<Entry/>)
    expect(await screen.findByText('Sign in with Microsoft')).toBeTruthy()
    expect(screen.getByText('Explore the demo').getAttribute('href')).toBe('/demo')
    expect(screen.queryByRole('navigation')).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
  })
})
