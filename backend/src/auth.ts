import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose'

export type Config = { tenant: string; audience: string; client: string; origin: string }
export const guid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i
const authority = 'https://login.microsoftonline.com/'
const issuer = (tenant: string) => authority + tenant + '/v2.0'

export async function discoverKeys(tenant: string) {
  const expected = issuer(tenant)
  const response = await fetch(expected + '/.well-known/openid-configuration', {
    redirect: 'error', signal: AbortSignal.timeout(7000),
  })
  if (!response.ok) throw new Error('Microsoft discovery failed')
  const metadata = await response.json() as { issuer: string; jwks_uri: string }
  const url = new URL(metadata.jwks_uri)
  if (metadata.issuer !== expected || url.origin !== 'https://login.microsoftonline.com' ||
      url.username || url.password) throw new Error('Unexpected Microsoft metadata')
  // JOSE caches the trusted key set and refreshes it for signing-key rotations.
  return createRemoteJWKSet(url, { timeoutDuration: 5000 })
}

export async function verify(token: string, config: Config, keys: JWTVerifyGetKey) {
  const { payload } = await jwtVerify(token, keys, {
    algorithms: ['RS256'], issuer: issuer(config.tenant), audience: config.audience,
    requiredClaims: ['exp', 'nbf', 'sub', 'oid', 'tid', 'ver', 'azp'],
  })
  if (payload.aud !== config.audience || payload.tid !== config.tenant ||
      payload.ver !== '2.0' || payload.azp !== config.client ||
      typeof payload.oid !== 'string' || !guid.test(payload.oid) ||
      typeof payload.sub !== 'string' || !payload.sub.trim() ||
      (payload.idtyp !== undefined && payload.idtyp !== 'user')) {
    throw new Error('Invalid delegated identity')
  }
  return payload
}
