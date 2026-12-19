import test from 'node:test'
import assert from 'node:assert/strict'
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose'
import request from 'supertest'
import { createApp } from '../src/app.js'

const config = {
  tenant: '11111111-1111-4111-8111-111111111111',
  audience: '22222222-2222-4222-8222-222222222222',
  client: '33333333-3333-4333-8333-333333333333',
  origin: 'http://localhost:5173',
}
const pair = await generateKeyPair('RS256')
const jwk = await exportJWK(pair.publicKey)
const api = request(createApp(config, createLocalJWKSet({ keys: [{ ...jwk, kid: 'test' }] })))
const now = Math.floor(Date.now()/1000)
const valid = {
  iss: 'https://login.microsoftonline.com/' + config.tenant + '/v2.0',
  tid: config.tenant, aud: config.audience, azp: config.client, ver: '2.0',
  sub: 'test-user', oid: '44444444-4444-4444-8444-444444444444',
  exp: now + 600, nbf: now - 10, scp: 'access_as_user', roles: ['IT.Access'],
}
async function sign(changes: Record<string, unknown>, key = pair.privateKey) {
  return new SignJWT({ ...valid, ...changes }).setProtectedHeader({ alg: 'RS256', kid: 'test' }).sign(key)
}
async function get(path: string, claims: Record<string, unknown>, status: number) {
  const token = await sign(claims)
  return api.get('/api/' + path).set('Authorization', 'Bearer ' + token).expect(status)
}

test('health is public and contains no configuration', async () => {
  await api.get('/api/health').expect(200, { status: 'ok' })
})
test('CORS allows only the portal', async () => {
  await api.options('/api/it').set('Origin', config.origin).expect('Access-Control-Allow-Origin', config.origin)
  const denied = await api.get('/api/health').set('Origin', 'https://other.example')
  assert.equal(denied.headers['access-control-allow-origin'], undefined)
})
test('every protected route rejects missing tokens and asserted client roles', async () => {
  for (const path of ['profile','it','hr','finance','admin']) {
    await api.get('/api/' + path).set('X-Roles', 'Portal.Admin').expect(401)
  }
})
test('wrong signing key with the same kid', async () => {
  const other = await generateKeyPair('RS256')
  const token = await sign({}, other.privateKey)
  await api.get('/api/it').set('Authorization', 'Bearer ' + token).expect(401)
})
for (const [name, changes] of Object.entries({
  expired: { exp: now - 1 }, premature: { nbf: now + 300 }, noExpiry: { exp: undefined },
  noNotBefore: { nbf: undefined }, wrongAudience: { aud: 'other' },
  frontendIdToken: { aud: config.client, scp: undefined, azp: undefined },
  wrongIssuer: { iss: 'https://other.example' }, wrongTenant: { tid: config.client },
  wrongClient: { azp: config.audience }, wrongVersion: { ver: '1.0' },
  appOnly: { idtyp: 'app' }, noSubject: { sub: undefined }, noObjectId: { oid: undefined },
})) {
  test('rejects ' + name, async () => { await get('profile', changes, 401) })
}
test('scope required even with a role', async () => {
  for (const scp of [undefined, 'read', 'access_as_user.extra']) await get('it', { scp }, 403)
})
test('no role allows own profile only', async () => {
  const response = await get('profile', { roles: undefined }, 200)
  assert.deepEqual(response.body.announcements, [])
  for (const roles of [undefined, [], 'IT.Access', ['it.access']]) await get('it', { roles }, 403)
})
const roles = { it: 'IT.Access', hr: 'HR.Access', finance: 'Finance.Access', admin: 'Portal.Admin' }
for (const [page, role] of Object.entries(roles)) {
  test(role + ' grants only its own department', async () => {
    for (const path of Object.keys(roles)) {
      const response = await get(path, { roles: [role] }, path === page ? 200 : 403)
      assert.equal(Boolean(response.body.items), path === page)
    }
  })
}
test('multiple roles combine without exposing other announcements', async () => {
  const claims = { roles: ['IT.Access', 'Portal.Admin'], scp: 'read access_as_user' }
  await get('it', claims, 200)
  await get('admin', claims, 200)
  await get('finance', claims, 403)
  const profile = await get('profile', claims, 200)
  assert.deepEqual(profile.body.announcements.map((row: string[]) => row[0]), ['IT'])
})

// Lab names label test scenarios only. Authorization receives synthetic claims.
const scenarios = [
  { label: 'James Wilson', role: 'IT.Access', path: 'it', news: 'IT' },
  { label: 'Emma Lee', role: 'HR.Access', path: 'hr', news: 'HR' },
  { label: 'Noah Smith', role: 'Finance.Access', path: 'finance', news: 'Finance' },
]
for (const scenario of scenarios) {
  test('simulated RBAC: ' + scenario.label, async () => {
    const claims = { roles: [scenario.role] }
    const profile = await get('profile', claims, 200)
    assert.deepEqual(profile.body.announcements.map((row: string[]) => row[0]), [scenario.news])
    for (const path of ['it', 'hr', 'finance', 'admin']) {
      const allowed = path === scenario.path
      const result = await get(path, claims, allowed ? 200 : 403)
      if (allowed) assert.ok(Array.isArray(result.body.items) && result.body.items.length > 0)
      else assert.deepEqual(result.body, { error: 'Forbidden' })
    }
  })
}
