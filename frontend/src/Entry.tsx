import AuthGate from './AuthGate'
import { DemoPortal, type DemoData } from './App'

const sample: DemoData = {
  profile: {
    name: 'Jamie Park',
    email: 'jamie.park@example.com',
    username: 'jamie.park@example.com',
    announcements: [
      ['IT', 'Laptop upgrades', 'Book a time with the service desk to swap your laptop.'],
      ['HR', 'New starter orientation', 'Meet the team on Monday at 9 am in the Sydney office.'],
      ['Finance', 'Expense claims', 'Submit receipts by Friday for the next payment run.'],
      ['Admin', 'Quarterly access review', 'Team leads can review department assignments this week.'],
    ],
  },
  departments: {
    IT: { items: [['Assigned device', 'Haru Laptop 042'], ['Operating system', 'Windows 11'], ['Support request', 'USB-C dock requested']] },
    HR: { items: [['Position', 'Graduate analyst'], ['Office', 'Sydney'], ['Annual leave', '12 days available']] },
    Finance: { items: [['Travel claim', 'Airport transfer'], ['Amount', 'A$48.00'], ['Status', 'Approved for reimbursement']] },
    Admin: { items: [['Review', 'Quarterly access review'], ['Departments reviewed', '3 of 4'], ['Pending review', 'Finance']] },
  },
}

// A full page navigation separates the public tour from the MSAL session.
export default function Entry() {
  return (location.pathname === '/demo' || location.pathname.startsWith('/demo/')) ? <DemoPortal sample={sample}/> : <AuthGate/>
}
