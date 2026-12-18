import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import App from '../src/App'

const ids = {
  client: '11111111-1111-4111-8111-111111111111',
  tenant: '22222222-2222-4222-8222-222222222222',
}
const client = {
  initialize: vi.fn(),
  handleRedirectPromise: vi.fn(),
  getActiveAccount: vi.fn(),
  setActiveAccount: vi.fn(),
  loginRedirect: vi.fn(),
  logoutRedirect: vi.fn(),
}

vi.mock('@azure/msal-browser', () => ({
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
  client.getActiveAccount.mockReturnValue(null)
  client.handleRedirectPromise.mockResolvedValue(null)
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.resetAllMocks()
})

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
  it.each(cases)('enforces %j on links, cards and direct routes', (roles, expected) => {
    render(<App user={identity(roles)} onSignOut={vi.fn()}/>)
    for (const page of Object.keys(details)) {
      expect(document.querySelectorAll('a[href="/' + page.toLowerCase() + '"]')).toHaveLength(expected.includes(page) ? 2 : 0)
    }
    for (const [page, detail] of Object.entries(details)) {
      navigate(page)
      const allowed = expected.includes(page)
      expect(screen.getByRole('heading', { name: allowed ? page : '403 Access Denied' })).toBeTruthy()
      expect(!!screen.queryByText(detail)).toBe(allowed)
    }
  })
  it.each([undefined, null, 'IT.Access', { role: 'IT.Access' }])('denies invalid claims %j', roles => {
    navigate('IT')
    const user = identity()
    Object.assign(user.idTokenClaims, { roles })
    render(<App user={user} onSignOut={vi.fn()}/>)
    expect(screen.getByText('403 Access Denied')).toBeTruthy()
    navigate('Dashboard')
    expect(screen.getByText('No departments are assigned to your account.')).toBeTruthy()
    expect(screen.queryByText('New laptops are available')).toBeNull()
  })
  it('uses the account name, email, username and initials without needing roles', () => {
    navigate('Profile')
    render(<App user={identity()} onSignOut={vi.fn()}/>)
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
    render(<App user={identity(['IT.Access'])} onSignOut={vi.fn()}/>)
    fireEvent.click(screen.getByText('Return to dashboard'))
    expect(location.pathname).toBe('/')
    expect(screen.getByText('New laptops are available')).toBeTruthy()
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
