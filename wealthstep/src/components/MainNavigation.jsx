import { Link } from 'react-router-dom'

const navigationItems = [
  {
    to: '/customers-list',
    label: 'Customers',
    icon: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),
  },
  {
    to: '/inbox',
    label: 'Inbox',
    icon: (
      <>
        <path d="M4 4h16v16H4z" />
        <path d="M4 13h4l2 3h4l2-3h4" />
      </>
    ),
  },
  {
    to: '/dashboard',
    label: 'Dashboard',
    icon: (
      <>
        <path d="M4 19V9" />
        <path d="M10 19V5" />
        <path d="M16 19v-7" />
        <path d="M22 19V3" />
      </>
    ),
  },
]

export default function MainNavigation({
  activePath,
  compact = false,
  onNavigate,
  className = '',
}) {
  return (
    <nav aria-label="Main navigation" className={className}>
      {navigationItems.map(({ to, label, icon }) => {
        const active = activePath === to

        return (
          <Link
            key={to}
            to={to}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={`flex items-center gap-3 rounded-lg transition ${
              compact
                ? `h-10 w-full px-4 text-left text-[10px] ${
                    active
                      ? 'bg-[#4059e8] text-white shadow-[0_4px_12px_rgba(82,108,255,0.3)]'
                      : 'text-[#aeb5d2] hover:bg-white/10 hover:text-white'
                  }`
                : `h-11 px-4 text-sm ${
                    active
                      ? 'bg-[#4059e8] font-medium text-white shadow-lg shadow-indigo-950/20'
                      : 'text-[#aeb5d2] hover:bg-white/10 hover:text-white'
                  }`
            }`}
          >
            <svg
              className="h-4 w-4 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              aria-hidden="true"
            >
              {icon}
            </svg>
            {label}
          </Link>
        )
      })}
    </nav>
  )
}
