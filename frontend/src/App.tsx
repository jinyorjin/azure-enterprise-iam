import type { AccountInfo } from '@azure/msal-browser'
import { useEffect, useState } from 'react'

import { BrowserRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { ArrowRight, ChevronRight, LayoutDashboard, LogOut, Monitor, ShieldCheck,
  UserRound, UsersRound, Wallet, Megaphone } from 'lucide-react'

const departments = {
  IT: {
    path: '/it', icon: Monitor, color: 'blue',
    role: 'IT.Access',
    summary: 'Devices, software and support',
    items: [['Assigned device', 'Surface Laptop 6'], ['Software', 'Microsoft 365'], ['Support', 'helpdesk@example.com']],
  },
  HR: {
    path: '/hr', icon: UsersRound, color: 'purple',
    role: 'HR.Access',
    summary: 'Leave, benefits and policies',
    items: [['Annual leave', '12 days available'], ['Next leave', 'None scheduled'], ['People team', 'hr@example.com']],
  },
  Finance: {
    path: '/finance', icon: Wallet, color: 'green',
    role: 'Finance.Access',
    summary: 'Payroll and expenses',
    items: [['Pay cycle', 'Monthly'], ['Pending expenses', '$0.00'], ['Payroll team', 'payroll@example.com']],
  },
  Admin: {
    path: '/admin', icon: ShieldCheck, color: 'orange',
    role: 'Portal.Admin',
    summary: 'Users, roles and access',
    items: [['Access requests', 'No pending requests']],
  },
}
type Department = keyof typeof departments
const sections = Object.keys(departments) as Department[]
const news = [
  ['IT', 'New laptops are available', 'Contact the help desk to check your upgrade eligibility.'],
  ['HR', 'Annual leave planning', 'Share your preferred dates with your manager before the next planning meeting.'],
  ['Finance', 'Monthly expense reminder', 'Send receipts to Finance by the last business day of the month.'],
] as const

export function Brand() {
  return <div className="brand">Haru Technologies</div>
}

function Artwork() {
  return <svg className="art" aria-hidden="true" viewBox="0 0 520 240" preserveAspectRatio="none">
    <defs>
      {['#b4eaff #388dff #4046db', '#86dfff #1266e5 #3230ac', '#dafaff #52ceff #1475f6'].map((colors,i) =>
        <linearGradient key={i} id={'wave'+i} x2=".8" y2="1">
          {colors.split(' ').map((color,j) => <stop key={color} offset={j/2} stopColor={color}/>)}
        </linearGradient>)}
    </defs>
    <path fill="url(#wave0)" d="M20 250 C310 210 190 -100 550 -18 L550 260Z"/>
    <path fill="url(#wave1)" d="M110 250 C345 187 204 20 546 61 L550 260Z"/>
    <path fill="url(#wave2)" d="M-10 250 C230 161 336 340 535 5 L535 250Z"/>
    <path fill="url(#wave0)" d="M184 250 Q421 269 540 90 L540 250Z"/>
  </svg>
}

function Details({items}: {items: string[][]}) {
  return <dl className="panel">{items.map(([label,value]) =>
    <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
}

function allowedDepartments(roles: unknown) {
  if (!Array.isArray(roles)) return []
  return sections.filter(name => roles.includes(departments[name].role))
}

function Dashboard({ firstName, allowed }: { firstName: string, allowed: Department[] }) {
  const announcements = news.filter(([name]) => allowed.includes(name))
  const [today] = useState(() => new Date().toLocaleDateString('en-AU', { dateStyle: 'full' }))
  return <>
    <section className="banner">
      <Artwork/>
      <div className="copy">
        <time>{today}</time>
        <h1>Welcome back, {firstName}</h1>
        <Link className="button" to="/profile">View profile <ArrowRight size={17}/></Link>
      </div>
    </section>
    <h2>Departments</h2>
    {!allowed.length && <p>No departments are assigned to your account.</p>}
    <div className="cards">{allowed.map(name => {
      const {icon: Icon, color, summary, path} = departments[name]
      return <Link className="panel card" key={name} to={path}>
        <span className={'icon '+color}><Icon/></span><ChevronRight className="arrow" size={18}/>
        <strong>{name}</strong><small>{summary}</small>
      </Link>
    })}</div>
    <h2><Megaphone size={21}/>Announcements</h2>
    {!announcements.length && <p>No announcements.</p>}
    <div className="panel">{announcements.map(([name,title,body]) =>
      <article key={name}><span className={'tag '+departments[name].color}>{name}</span>
        <div><strong>{title}</strong><p>{body}</p></div></article>)}</div>
  </>
}

type PortalProps = {
  user: Pick<AccountInfo, 'name' | 'username' | 'idTokenClaims'>
  onSignOut: () => void
}

export default function App(props: PortalProps) {
  return <BrowserRouter><Portal {...props}/></BrowserRouter>
}

function Portal({ user, onSignOut }: PortalProps) {
  const { pathname } = useLocation()
  useEffect(() => {
    const heading = document.querySelector('main h1')?.textContent
    document.title = (pathname === '/' ? 'Dashboard' : heading) + ' | Haru Technologies'
    window.scrollTo(0, 0)
  }, [pathname])

  const claims = user.idTokenClaims
  const allowed = allowedDepartments(claims?.roles)
  const email = typeof claims?.email === 'string' ? claims.email.trim() : ''
  const fullName = user.name?.trim() || claims?.name?.trim() || email || user.username.trim() || 'Employee'
  const parts = fullName.split(/\s+/)
  const givenName = user.idTokenClaims?.given_name
  const firstName = (typeof givenName === 'string' && givenName.trim()) || parts[0]
  const initials = (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase()
  const profile = [
    ['Full name', fullName],
    ['Email', email || 'Not provided by Microsoft'],
    ['Username', user.username],
    ['Company', 'Haru Technologies'],
  ]

  return <div className="shell">
    <header><Brand/>
      <Link className="person" to="/profile"><span>{initials}</span>{fullName}</Link>
      <button onClick={onSignOut}><LogOut size={19}/>Sign out</button>
    </header>
    <nav>
      <NavLink end to="/"><LayoutDashboard size={19}/>Dashboard</NavLink>
      <NavLink to="/profile" end><UserRound size={19}/>Profile</NavLink>
      {allowed.length > 0 && <h3>Departments</h3>}
      {allowed.map(name => {
        const { icon: Icon, path } = departments[name]
        return <NavLink key={name} end to={path}><Icon size={19}/>{name}</NavLink>
      })}
    </nav>
    <main className="content">
      <Routes>
        <Route path="/" element={<Dashboard firstName={firstName} allowed={allowed}/>}/>
        <Route path="/profile" element={<>
          <Link to="/">Dashboard</Link> / Profile
          <h1>Profile</h1>
          <p>Your employee details</p>
          <Details items={profile}/>
        </>}/>
        {sections.map(name => {
          const department = departments[name]
          return <Route key={name} path={department.path} element={allowed.includes(name) ? <>
            <Link to="/">Dashboard</Link> / {name}
            <h1>{name}</h1>
            <p>{department.summary}</p>
            {name === 'Admin' && <p>Read-only preview.</p>}
            <Details items={department.items}/>
          </> : <>
            <h1>403 Access Denied</h1>
            <p>Your account does not have access to this department.</p>
            <Link to="/">Return to dashboard</Link>
          </>}/>
        })}
        <Route path="*" element={<>
          <h1>404 Not Found</h1>
          <p>This page does not exist.</p>
          <Link to="/">Return to dashboard</Link>
        </>}/>
      </Routes>
    </main>
  </div>
}
