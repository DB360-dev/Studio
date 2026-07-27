import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { qk } from '@/lib/queryKeys'
import type { Profile, UserRole } from '@/types/domain'

interface SessionValue {
  session: Session | null
  profile: Profile | null
  loading: boolean
  can: (...roles: UserRole[]) => boolean
  signOut: () => Promise<void>
}

const SessionContext = createContext<SessionValue | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setReady(true)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  const { data: profile, isPending } = useQuery({
    queryKey: qk.profile(session?.user.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles').select('*').eq('id', session!.user.id).single()
      if (error) throw new Error(error.message)
      return data as Profile
    },
    enabled: Boolean(session?.user.id),
    staleTime: 5 * 60 * 1000,
  })

  const can = (...roles: UserRole[]) =>
    Boolean(profile && (profile.role === 'admin' || roles.includes(profile.role)))

  const signOut = async () => { await supabase.auth.signOut() }

  return (
    <SessionContext.Provider
      value={{
        session,
        profile: profile ?? null,
        loading: !ready || (Boolean(session) && isPending),
        can,
        signOut,
      }}
    >
      {children}
    </SessionContext.Provider>
  )
}

export function useSession() {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSession must be used inside SessionProvider')
  return ctx
}
