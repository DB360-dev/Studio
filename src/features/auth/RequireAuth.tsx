import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useSession } from './useSession'
import type { UserRole } from '@/types/domain'

export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, loading } = useSession()
  const location = useLocation()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper">
        <span className="eyebrow text-faint">Loading workspace</span>
      </div>
    )
  }

  if (!session) {
    return <Navigate to="/signin" replace state={{ from: location.pathname + location.search }} />
  }

  return <>{children}</>
}

/** Keeps signed-in users off the sign-in and join screens. */
export function RedirectIfSignedIn({ children }: { children: ReactNode }) {
  const { session, loading } = useSession()
  if (loading) return null
  return session ? <Navigate to="/" replace /> : <>{children}</>
}

/** Wrap any control that writes. Read stays open to the whole studio. */
export function RequireRole({ roles, children, fallback = null }: {
  roles: UserRole[]; children: ReactNode; fallback?: ReactNode
}) {
  const { can } = useSession()
  return can(...roles) ? <>{children}</> : <>{fallback}</>
}
