import { ApiData, type Profile, type DepartmentData } from './ApiData'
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
  },
  HR: {
    path: '/hr', icon: UsersRound, color: 'purple',
    role: 'HR.Access',
    summary: 'Leave, benefits and policies',
  },
  Finance: {
    path: '/finance', icon: Wallet, color: 'green',
    role: 'Finance.Access',
    summary: 'Payroll and expenses',
  },
  Admin: {
    path: '/admin', icon: ShieldCheck, color: 'orange',
    role: 'Portal.Admin',
    summary: 'Users, roles and access',
  },
}
export type Department = keyof typeof departments
const sections = Object.keys(departments) as Department[]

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

function Dashboard({ firstName, allowed, sample }: { firstName: string, allowed: Department[], sample?: Profile }) {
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
    {sample ? <Announcements profile={sample} allowed={allowed}/> :
      <ApiData<Profile> path="/profile">{profile => <Announcements profile={profile} allowed={allowed}/>}</ApiData>}
  </>
}

function Announcements({ profile, allowed }: { profile: Profile, allowed: Department[] }) {
  const announcements = profile.announcements.filter(([name]) => allowed.some(section => section === name))
  if (!announcements.length) return <p>No announcements.</p>
  return <div className="panel">{announcements.map(([name,title,body]) =>
    <article key={name}><span className={'tag '+departments[name as Department].color}>{name}</span>
      <div><strong>{title}</strong><p>{body}</p></div></article>)}</div>
}

type PortalProps = {
  user: Pick<AccountInfo, 'name' | 'username' | 'idTokenClaims'>
  onSignOut: () => void
}

export default function App(props: PortalProps) {
  return <BrowserRouter><Portal {...props}/></BrowserRouter>
}

export type DemoData = {
  profile: Required<Profile>
  departments: Record<Department, DepartmentData>
}

export function DemoPortal({ sample }: { sample: DemoData }) {
  return <BrowserRouter basename="/demo"><Portal sample={sample}/></BrowserRouter>
}

function Portal(props: PortalProps | { sample: DemoData }) {
  const { pathname } = useLocation()
  useEffect(() => {
    const heading = document.querySelector('main h1')?.textContent
    document.title = (pathname === '/' ? 'Dashboard' : heading) + ' | Haru Technologies'
    window.scrollTo(0, 0)
  }, [pathname])

  const sample = 'sample' in props ? props.sample : undefined
  const user = 'user' in props ? props.user : props.sample.profile
  const claims = 'user' in props ? props.user.idTokenClaims : undefined
  const allowed = sample ? sections : allowedDepartments(claims?.roles)
  const email = typeof claims?.email === 'string' ? claims.email.trim() : ''
  const fullName = user.name?.trim() || claims?.name?.trim() || email || user.username.trim() || 'Employee'
  const parts = fullName.split(/\s+/)
  const givenName = claims?.given_name
  const firstName = (typeof givenName === 'string' && givenName.trim()) || parts[0]
  const initials = (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase()

  return <div className="shell">
    <header><Brand/>
      <Link className="person" to="/profile"><span>{initials}</span>{fullName}</Link>
      {'sample' in props ? <a className="exit-demo" href="/"><LogOut size={19}/>Exit demo</a>
        : <button onClick={props.onSignOut}><LogOut size={19}/>Sign out</button>}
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
      {sample && <div className="demo-note">Public demo - Sample data only</div>}
      <Routes>
        <Route path="/" element={<Dashboard firstName={firstName} allowed={allowed} sample={sample?.profile}/>}/>
        <Route path="/profile" element={<>
          <Link to="/">Dashboard</Link> / Profile
          <h1>Profile</h1>
          <p>Your employee details</p>
          {sample ? <Details items={[
            ['Full name', sample.profile.name], ['Email', sample.profile.email],
            ['Username', sample.profile.username], ['Company', 'Haru Technologies'],
          ]}/> : <ApiData<Profile> path="/profile">{profile => <Details items={[
            ['Full name', profile.name || fullName],
            ['Email', profile.email || email || 'Not provided by Microsoft'],
            ['Username', profile.username || user.username],
            ['Company', 'Haru Technologies'],
          ]}/>}</ApiData>}
        </>}/>
        {sections.map(name => {
          const department = departments[name]
          return <Route key={name} path={department.path} element={allowed.includes(name) ? <>
            <Link to="/">Dashboard</Link> / {name}
            <h1>{name}</h1>
            <p>{department.summary}</p>
            {name === 'Admin' && <p>Read-only preview.</p>}
            {sample ? <Details items={sample.departments[name].items}/> :
            <ApiData<DepartmentData> key={department.path} path={department.path}>
              {data => <Details items={data.items}/>}
            </ApiData>}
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
