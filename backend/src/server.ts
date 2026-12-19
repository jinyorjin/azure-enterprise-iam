import { createApp } from './app.js'
import { discoverKeys, guid } from './auth.js'

function identifier(key: string) {
  const value = process.env[key]?.trim().toLowerCase()
  if (!value || !guid.test(value)) throw new Error('Invalid ' + key)
  return value
}

const config = {
  tenant: identifier('ENTRA_TENANT_ID'),
  audience: identifier('ENTRA_API_CLIENT_ID'),
  client: identifier('ENTRA_FRONTEND_CLIENT_ID'),
  origin: process.env.FRONTEND_ORIGIN ?? '',
}
const hosted = Boolean(process.env.WEBSITE_SITE_NAME)
const origin = new URL(config.origin)
if (origin.origin !== config.origin || (origin.protocol !== 'https:' && (hosted || config.origin !== 'http://localhost:5173')) ||
    config.client === config.audience) throw new Error('Invalid origin or application IDs')

const port = Number(process.env.PORT ?? 3001)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT')
const host = hosted ? '0.0.0.0' : '127.0.0.1'
const keys = await discoverKeys(config.tenant)
createApp(config, keys).listen(port, host, () => {
  console.info('Haru Employee API listening on port ' + port)
})
