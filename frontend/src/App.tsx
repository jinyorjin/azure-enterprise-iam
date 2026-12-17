import { useEffect, useState } from 'react'
import { ArrowRight, ChevronRight, LayoutDashboard, LogOut, Monitor, ShieldCheck,
  UserRound, UsersRound, Wallet, Megaphone, type LucideIcon } from 'lucide-react'

const departments = {
  IT: {
    icon: Monitor, color: 'blue', summary: 'Devices, software and support',
    items: [['Assigned device', 'Surface Laptop 6'], ['Software', 'Microsoft 365'], ['Support', 'helpdesk@example.com']],
  },
  HR: {
    icon: UsersRound, color: 'purple', summary: 'Leave, benefits and policies',
    items: [['Annual leave', '12 days available'], ['Next leave', 'None scheduled'], ['People team', 'hr@example.com']],
  },
  Finance: {
    icon: Wallet, color: 'green', summary: 'Payroll and expenses',
    items: [['Pay cycle', 'Monthly'], ['Pending expenses', '$0.00'], ['Payroll team', 'payroll@example.com']],
  },
  Admin: {
    icon: ShieldCheck, color: 'orange', summary: 'Users, roles and access',
    items: [['Demo role', 'Employee'], ['Access requests', 'No pending requests'], ['Directory', 'Disconnected']],
  },
}
type Department = keyof typeof departments
const sections = Object.keys(departments) as Department[]
const pages = ['Dashboard', 'Profile', ...sections]
const profile = [['Full name', 'Alex Morgan'], ['Email', 'alex.morgan@example.com'],
  ['Job title', 'Product designer'], ['Office', 'Sydney'], ['Employee ID', 'EMP-1042']]
const news = [
  ['IT', 'New laptops are available', 'Contact the help desk to check your upgrade eligibility.'],
  ['HR', 'Annual leave planning', 'Share your preferred dates with your manager before the next planning meeting.'],
  ['Finance', 'Monthly expense reminder', 'Send receipts to Finance by the last business day of the month.'],
] as const

function Brand() {
  return <div className="brand"><span className="mark" aria-hidden="true" />Employee portal</div>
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

function Dashboard() {
  const [today] = useState(() => new Date().toLocaleDateString('en-AU', { dateStyle: 'full' }))
  return <>
    <section className="banner">
      <Artwork/>
      <div className="copy">
        <time>{today}</time>
        <h1>Welcome back, Alex</h1>
        <a className="button" href="#Profile">View profile <ArrowRight size={17}/></a>
      </div>
    </section>
    <h2>Departments</h2>
    <div className="cards">{sections.map(name => {
      const {icon: Icon, color, summary} = departments[name]
      return <a className="panel card" key={name} href={'#'+name}>
        <span className={'icon '+color}><Icon/></span><ChevronRight className="arrow" size={18}/>
        <strong>{name}</strong><small>{summary}</small>
      </a>
    })}</div>
    <h2><Megaphone size={21}/>Announcements</h2>
    <div className="panel">{news.map(([name,title,body]) =>
      <article key={name}><span className={'tag '+departments[name].color}>{name}</span>
        <div><strong>{title}</strong><p>{body}</p></div></article>)}</div>
  </>
}

function currentPage() {
  const hash = location.hash.slice(1)
  return pages.includes(hash) ? hash : 'Dashboard'
}

export default function App() {
  const [active, setActive] = useState(() => {
    try {
      return sessionStorage.getItem('demo') === 'yes'
    } catch {
      return false
    }
  })

  function setDemoSession(signedIn: boolean) {
    setActive(signedIn)
    try {
      if (signedIn) sessionStorage.setItem('demo', 'yes')
      else sessionStorage.removeItem('demo')
    } catch {
      // Storage can be blocked or full. React state still works until reload.
    }
  }

  const [page,setPage] = useState(currentPage)
  useEffect(() => {
    function navigate() {
      setPage(currentPage())
      window.scrollTo(0,0)
    }
    window.addEventListener('hashchange',navigate)
    return () => window.removeEventListener('hashchange',navigate)
  },[])
  useEffect(() => {
    document.title = (active ? page : 'Login') + ' | Employee portal'
  },[active,page])

  if (!active) return <main className="login">
    <section className="panel">
      <div className="splash"><Artwork/><Brand/></div>
      <div className="intro">
        <h1>Welcome</h1>
        <p>Explore your employee dashboard, profile and department resources.</p>
        <button className="button" onClick={() => {
          setDemoSession(true)
        }}>Continue as Alex Morgan <ArrowRight size={18}/></button>
        <small>Local demo · No Microsoft account required</small>
      </div>
    </section>
  </main>

  function link(name: string, Icon: LucideIcon) {
    return <a key={name} href={'#'+name} aria-current={page === name ? 'page' : undefined}>
      <Icon size={19}/>{name}</a>
  }
  const department = departments[page as Department]
  return <div className="shell">
    <header><Brand/><span className="demo">Local demo</span>
      <a className="person" href="#Profile"><span>AM</span>Alex Morgan</a>
      <button title="Sign out" aria-label="Sign out" onClick={() => {
        setDemoSession(false)
        location.hash = 'Login'
      }}><LogOut size={19}/></button>
    </header>
    <nav>
      {link('Dashboard',LayoutDashboard)}{link('Profile',UserRound)}
      <h3>Departments</h3>
      {sections.map(name => link(name,departments[name].icon))}
    </nav>
    <main className="content" key={page}>
      {page === 'Dashboard' ? <Dashboard/> : <>
        <a href="#Dashboard">Dashboard</a> / {page}
        <h1>{page}</h1>
        <p>{department?.summary ?? 'Your employee details'}</p>
        {page === 'Admin' && <p>Read-only preview visible to all demo users.</p>}
        <Details items={department?.items ?? profile}/>
      </>}
    </main>
  </div>
}
