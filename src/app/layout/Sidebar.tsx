import { NavLink } from 'react-router-dom'
import { Boxes, LayoutGrid, Images, CheckSquare, Film, Send, Sliders, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useSession } from '@/features/auth/useSession'
import { ROLE_LABEL } from '@/lib/constants'
import type { UserRole } from '@/types/domain'

const nav: { to: string; label: string; icon: typeof LayoutGrid; end?: boolean; roles?: UserRole[] }[] = [
  { to: '/', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/products', label: 'Products', icon: Boxes },
  { to: '/generation', label: 'Generation', icon: Images },
  { to: '/review', label: 'Review queue', icon: CheckSquare },
  { to: '/videos', label: 'Videos', icon: Film },
  { to: '/publishing', label: 'Publishing', icon: Send },
  { to: '/presets', label: 'Presets', icon: Sliders },
  { to: '/team', label: 'Team', icon: Users, roles: ['admin'] },
]

export function Sidebar() {
  const { profile, signOut, can } = useSession()

  return (
    <aside className="flex w-[208px] shrink-0 flex-col border-r border-hairline bg-panel">
      <div className="flex h-14 items-center gap-2 border-b border-hairline px-4">
        <span className="flex gap-[3px]" aria-hidden>
          <span className="h-3 w-1.5 rounded-sm bg-patch-amber" />
          <span className="h-3 w-1.5 rounded-sm bg-patch-blue" />
          <span className="h-3 w-1.5 rounded-sm bg-patch-green" />
        </span>
        <span className="font-display text-[13px] font-semibold tracking-[-0.01em]">Studio Pipeline</span>
      </div>

      <nav className="flex-1 overflow-y-auto p-2">
        {nav
          .filter((item) => !item.roles || can(...item.roles))
          .map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'mb-0.5 flex items-center gap-2.5 rounded px-2.5 py-1.5 text-[13px] transition-colors',
                  isActive ? 'bg-ink text-paper' : 'text-muted hover:bg-paper hover:text-ink',
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              {label}
            </NavLink>
          ))}
      </nav>

      <div className="border-t border-hairline p-3">
        <p className="truncate text-[13px] font-medium text-ink">{profile?.full_name || 'Unnamed user'}</p>
        <p className="eyebrow mt-0.5">{profile ? ROLE_LABEL[profile.role] : ''}</p>
        <button
          onClick={signOut}
          className="mt-2 text-meta text-muted underline underline-offset-2 transition-colors hover:text-ink"
        >
          Sign out
        </button>
      </div>
    </aside>
  )
}
