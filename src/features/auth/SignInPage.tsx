import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Fieldset, Input } from '@/components/ui/Field'
import { AuthLayout, FormError } from './AuthLayout'
import { signIn } from './api'
import { useWorkspaceNeedsOwner } from './hooks'

export default function SignInPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { data: needsOwner } = useWorkspaceNeedsOwner()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const from = (location.state as { from?: string } | null)?.from ?? '/'

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await signIn(email, password)
      navigate(from, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="Studio Pipeline"
      intro="Product shots in, approved campaign assets out."
      footer={
        needsOwner ? (
          <>
            Nobody has set this workspace up yet.{' '}
            <Link to="/join" className="font-medium text-ink underline underline-offset-2">
              Claim it
            </Link>{' '}
            to become the first admin.
          </>
        ) : (
          <>Need an account? Ask a studio admin to send you an invite link.</>
        )
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Fieldset label="Work email">
          <Input
            type="email" value={email} onChange={(e) => setEmail(e.target.value)}
            autoComplete="email" required placeholder="you@studio.com"
          />
        </Fieldset>
        <Fieldset label="Password">
          <Input
            type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password" required
          />
        </Fieldset>

        {error && <FormError>{error}</FormError>}

        <Button type="submit" variant="primary" loading={busy} className="w-full">
          Sign in
        </Button>
      </form>
    </AuthLayout>
  )
}
