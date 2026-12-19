import express from 'express'
import cors from 'cors'
import type { JWTVerifyGetKey, JWTPayload } from 'jose'
import { verify, type Config } from './auth.js'

const departments = {
  it: {
    role: 'IT.Access',
    items: [['Assigned device', 'Surface Laptop 6'], ['Software', 'Microsoft 365'], ['Support', 'helpdesk@example.com']],
    news: ['IT', 'New laptops are available', 'Contact the help desk to check your upgrade eligibility.'],
  },
  hr: {
    role: 'HR.Access',
    items: [['Annual leave', '12 days available'], ['Next leave', 'None scheduled'], ['People team', 'hr@example.com']],
    news: ['HR', 'Annual leave planning', 'Share your preferred dates with your manager before the next planning meeting.'],
  },
  finance: {
    role: 'Finance.Access',
    items: [['Pay cycle', 'Monthly'], ['Pending expenses', '$0.00'], ['Payroll team', 'payroll@example.com']],
    news: ['Finance', 'Monthly expense reminder', 'Send receipts to Finance by the last business day of the month.'],
  },
  admin: {
    role: 'Portal.Admin',
    items: [['Access requests', 'No pending requests']],
    news: null,
  },
}

function hasRole(user: JWTPayload, role: string) {
  return Array.isArray(user.roles) && user.roles.every(r => typeof r === 'string') && user.roles.includes(role)
}

export function createApp(config: Config, keys: JWTVerifyGetKey) {
  const app = express()
  app.disable('x-powered-by')
  app.use(cors({
    origin: (origin, done) => done(null, origin === config.origin),
    methods: ['GET'], allowedHeaders: ['Authorization'],
  }))
  app.get('/api/health', (_req, res) => { res.json({ status: 'ok' }) })

  app.use('/api', async (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    const token = /^Bearer +([^\s,]+)$/i.exec(req.get('Authorization') ?? '')?.[1]
    const unauthorized = () => res.set('WWW-Authenticate', 'Bearer').status(401).json({ error: 'Unauthorized' })
    if (!token) return unauthorized()
    let user: JWTPayload
    try {
      user = await verify(token, config, keys)
    } catch {
      return unauthorized()
    }
    if (typeof user.scp !== 'string' || !user.scp.split(' ').includes('access_as_user')) {
      return res.status(403).json({ error: 'Insufficient scope' })
    }
    res.locals.user = user
    next()
  })

  app.get('/api/profile', (_req, res) => {
    const user: JWTPayload = res.locals.user
    const announcements = Object.values(departments)
      .filter(d => hasRole(user, d.role) && d.news)
      .map(d => d.news)
    res.json({ name: user.name, username: user.preferred_username, email: user.email, announcements })
  })
  for (const [path, department] of Object.entries(departments)) {
    app.get('/api/' + path, (_req, res) => {
      if (!hasRole(res.locals.user, department.role)) return res.status(403).json({ error: 'Forbidden' })
      res.json({ items: department.items })
    })
  }
  return app
}
