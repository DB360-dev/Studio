import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Fieldset, Input } from '@/components/ui/Field'
import { Tag } from '@/components/ui/Status'
import { ROLE_LABEL } from '@/lib/constants'
import { stamp } from '@/lib/utils'
import { AuthLayout, FormError } from './AuthLayout'
import { signUp } from './api'
import { useInvitePreview, useWorkspaceNeedsOwner } from './hooks'

/**
 * One screen covers both ways in:
 *
 *   /join              fresh workspace — the first person becomes admin
 *   /join?token=...    an invite — email is fixed, role comes from the invite
 *
 * Anything else is a dead end with an explanation, not a blank form.
 */
export default function JoinPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const token = params.get('token')

  const { data: needsOwner, isPending: checkingWorkspace } = useWorkspaceNeedsOwner()
  const { data: invite, isPending: checkingInvite } = useInvitePreview(token)

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmSent, setConfirmSent] = useState(false)

  // An invite fixes the email — it is what the signup trigger matches against.
  useEffect(() => { if (invite?.email) setEmail(invite.email) }, [invite?.email])

  const checking = checkingWorkspace || (Boolean(token) && checkingInvite)
  const bootstrapping = !token && needsOwner === true
  const canJoin = bootstrapping || Boolean(invite)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (password.length < 8) return setError('Password must be at least 8 characters.')
    if (password !== confirm) return setError('The two passwords do not match.')

    setBusy(true)
    try {
      const { needsEmailConfirmation } = await signUp({
        email, password, fullName, inviteToken: token ?? undefined,
      })
      if (needsEmailConfirmation) setConfirmSent(true)
      else navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the account')
    } finally {
      setBusy(false)
    }
  }

  if (confirmSent) {
    return (
      <AuthLayout
        title="Check your email"
        intro={`Your account is created. Open the confirmation link we sent to ${email}, then sign in.`}
        footer={
          <>
            Confirmed already?{' '}
            <Link to="/signin" className="font-medium text-ink underline underline-offset-2">Sign in</Link>
          </>
        }
      >
        <p className="border-l-2 border-hairline pl-3 text-[13px] text-muted">
          Nothing arrived? Check spam, then ask an admin to resend the invite.
        </p>
      </AuthLayout>
    )
  }

  if (checking) {
    return (
      <AuthLayout title="Studio Pipeline" intro="Checking your link.">
        <div className="h-9 animate-pulse rounded border border-hairline bg-hairline/40" />
      </AuthLayout>
    )
  }

  // Dead ends, each with the specific reason and the way forward.
  if (!canJoin) {
    return (
      <AuthLayout
        title={token ? 'This link no longer works' : 'Studio Pipeline is invite only'}
        intro={
          token
            ? 'Invite links last seven days and can only be used once. This one has expired or has already been claimed.'
            : 'Accounts are created by a studio admin so that roles and access stay deliberate.'
        }
        footer={
          <>
            Already have an account?{' '}
            <Link to="/signin" className="font-medium text-ink underline underline-offset-2">Sign in</Link>
          </>
        }
      >
        <p className="border-l-2 border-hairline pl-3 text-[13px] text-muted">
          Ask an admin to send you a fresh link from the Team screen.
        </p>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title={bootstrapping ? 'Claim this workspace' : 'Create your account'}
      intro={
        bootstrapping
          ? 'Nobody has set this up yet, so the account you create now runs it.'
          : 'You have been invited to the studio. Set a password to finish.'
      }
      footer={
        <>
          Already have an account?{' '}
          <Link to="/signin" className="font-medium text-ink underline underline-offset-2">Sign in</Link>
        </>
      }
    >
      {bootstrapping && (
        <p className="mb-4 border-l-2 border-patch-amber bg-patch-amber/[0.04] py-2 pl-3 text-[13px] text-ink">
          This account becomes the <strong className="font-medium">admin</strong>. Once it exists, this
          screen closes and everyone else needs an invite link.
        </p>
      )}

      {invite && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded border border-hairline bg-panel px-3 py-2">
          <div className="min-w-0">
            <p className="eyebrow mb-0.5">Invited as</p>
            <p className="text-[13px] font-medium text-ink">{ROLE_LABEL[invite.role]}</p>
          </div>
          <Tag>Expires {stamp(invite.expires_at).split(',')[0]}</Tag>
        </div>
      )}

      <form onSubmit={submit} className="space-y-4">
        <Fieldset label="Full name">
          <Input
            value={fullName} onChange={(e) => setFullName(e.target.value)}
            autoComplete="name" required placeholder="Ayesha Khan"
          />
        </Fieldset>

        <Fieldset label="Work email" hint={invite ? 'Set by your invite' : undefined}>
          <Input
            type="email" value={email} onChange={(e) => setEmail(e.target.value)}
            autoComplete="email" required readOnly={Boolean(invite)}
            placeholder="you@studio.com"
          />
        </Fieldset>

        <Fieldset label="Password" hint="8 characters or more">
          <Input
            type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password" required minLength={8}
          />
        </Fieldset>

        <Fieldset label="Confirm password">
          <Input
            type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password" required
          />
        </Fieldset>

        {error && <FormError>{error}</FormError>}

        <Button type="submit" variant="primary" loading={busy} className="w-full">
          {bootstrapping ? 'Claim workspace' : 'Create account'}
        </Button>
      </form>
    </AuthLayout>
  )
}
