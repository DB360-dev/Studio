import { useState } from 'react'
import { Check, Copy, Plus, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { DataTable, type Column } from '@/components/common/DataTable'
import { EmptyState, ErrorState, Loading } from '@/components/common/EmptyState'
import { Panel, PanelBody, PanelHeader } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogFooter } from '@/components/ui/Dialog'
import { Fieldset, Input, Select } from '@/components/ui/Field'
import { Tag } from '@/components/ui/Status'
import { useToast } from '@/components/ui/Toast'
import { useSession } from '@/features/auth/useSession'
import { useCreateInvite, useChangeRole, useInvites, useMembers, useRevokeInvite } from '@/features/auth/hooks'
import { inviteLink } from '@/features/auth/api'
import { ROLE_LABEL } from '@/lib/constants'
import { relative, stamp } from '@/lib/utils'
import type { Invite, Profile, UserRole } from '@/types/domain'

const ROLES = Object.keys(ROLE_LABEL) as UserRole[]

export default function TeamPage() {
  const { profile, can } = useSession()
  const [inviting, setInviting] = useState(false)
  const [issued, setIssued] = useState<Invite | null>(null)

  const members = useMembers()
  const invites = useInvites()
  const changeRole = useChangeRole()
  const revoke = useRevokeInvite()

  if (!can('admin')) {
    return (
      <>
        <PageHeader eyebrow="Access" title="Team" />
        <EmptyState
          title="Admins only"
          body="Managing people and invites needs the admin role. Ask a studio admin if you think that is wrong."
        />
      </>
    )
  }

  const memberColumns: Column<Profile>[] = [
    {
      key: 'name', header: 'Person',
      render: (m) => (
        <div>
          <p className="font-medium text-ink">
            {m.full_name || 'Unnamed'}
            {m.id === profile?.id && <span className="ml-1.5 text-meta text-faint">you</span>}
          </p>
          <p className="font-mono text-[11px] text-muted">{m.id.slice(0, 8)}</p>
        </div>
      ),
    },
    {
      key: 'role', header: 'Role', width: '190px',
      render: (m) => (
        <Select
          value={m.role}
          disabled={changeRole.isPending}
          onChange={(e) => changeRole.mutate({ userId: m.id, role: e.target.value as UserRole })}
          className="h-7 py-0 text-[12px]"
        >
          {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </Select>
      ),
    },
    {
      key: 'joined', header: 'Joined', width: '120px', align: 'right',
      render: (m) => <span className="text-meta text-muted">{relative(m.created_at)}</span>,
    },
  ]

  const inviteColumns: Column<Invite>[] = [
    { key: 'email', header: 'Email', render: (i) => <span className="text-ink">{i.email}</span> },
    { key: 'role', header: 'Role', width: '140px', render: (i) => <Tag>{ROLE_LABEL[i.role]}</Tag> },
    {
      key: 'expires', header: 'Expires', width: '160px',
      render: (i) => <span className="text-meta text-muted">{stamp(i.expires_at)}</span>,
    },
    {
      key: 'actions', header: '', width: '150px', align: 'right',
      render: (i) => (
        <div className="flex items-center justify-end gap-2">
          <CopyLink token={i.token} />
          <button
            onClick={() => revoke.mutate(i.id)}
            className="rounded p-1 text-faint transition-colors hover:text-patch-red"
            aria-label={`Revoke invite for ${i.email}`}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Access"
        title="Team"
        description="Invite links last seven days and work once. The role is fixed when you send it."
        actions={
          <Button variant="primary" onClick={() => setInviting(true)}>
            <Plus className="h-3.5 w-3.5" /> Invite someone
          </Button>
        }
      />

      <div className="space-y-6">
        <Panel>
          <PanelHeader title="Members" description="Changing a role takes effect the next time they load a page." />
          <PanelBody className="p-4">
            {members.error ? <ErrorState error={members.error} retry={members.refetch} />
              : members.isPending ? <Loading rows={3} />
              : <DataTable columns={memberColumns} rows={members.data} />}
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader title="Open invites" description="Sent but not yet used." />
          <PanelBody className="p-4">
            {invites.error ? <ErrorState error={invites.error} retry={invites.refetch} />
              : invites.isPending ? <Loading rows={2} />
              : (
                <DataTable
                  columns={inviteColumns}
                  rows={invites.data}
                  empty={
                    <EmptyState
                      title="No open invites"
                      body="Invite a photographer, retoucher, reviewer or publisher to get them working."
                      action={<Button size="sm" onClick={() => setInviting(true)}>Invite someone</Button>}
                    />
                  }
                />
              )}
          </PanelBody>
        </Panel>
      </div>

      <InviteDialog
        open={inviting}
        onClose={() => setInviting(false)}
        onIssued={(invite) => { setInviting(false); setIssued(invite) }}
      />
      <IssuedDialog invite={issued} onClose={() => setIssued(null)} />
    </>
  )
}

function CopyLink({ token }: { token: string }) {
  const [copied, setCopied] = useState(false)
  const { notify } = useToast()

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink(token))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      notify('Could not reach the clipboard. Copy the link manually.', 'error')
    }
  }

  return (
    <button
      onClick={copy}
      className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-meta text-muted transition-colors hover:text-ink"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-patch-green" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? 'Copied' : 'Copy link'}
    </button>
  )
}

function InviteDialog({ open, onClose, onIssued }: {
  open: boolean; onClose: () => void; onIssued: (invite: Invite) => void
}) {
  const create = useCreateInvite()
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<UserRole>('editor')
  const [note, setNote] = useState('')

  const submit = () => {
    create.mutate({ email, role, note }, {
      onSuccess: (invite) => { setEmail(''); setNote(''); onIssued(invite) },
    })
  }

  return (
    <Dialog
      open={open} onClose={onClose}
      title="Invite someone"
      description="They set their own password. You decide what they can do."
    >
      <div className="space-y-4 p-4">
        <Fieldset label="Work email" hint="Must match the address they sign up with">
          <Input
            type="email" value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="ayesha@studio.com"
          />
        </Fieldset>

        <Fieldset label="Role">
          <Select value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
            {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </Select>
        </Fieldset>

        <p className="border-l-2 border-hairline pl-3 text-meta text-muted">{ROLE_HINT[role]}</p>

        <Fieldset label="Note" hint="Optional, for your own records">
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Freelance retoucher, AW25" />
        </Fieldset>
      </div>

      <DialogFooter>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" loading={create.isPending} disabled={!email.includes('@')} onClick={submit}>
          Create invite
        </Button>
      </DialogFooter>
    </Dialog>
  )
}

function IssuedDialog({ invite, onClose }: { invite: Invite | null; onClose: () => void }) {
  const { notify } = useToast()
  if (!invite) return null

  const link = inviteLink(invite.token)

  return (
    <Dialog
      open onClose={onClose}
      title="Send this link"
      description={`${invite.email} joins as ${ROLE_LABEL[invite.role].toLowerCase()}. The link works once and expires in seven days.`}
    >
      <div className="space-y-3 p-4">
        <div className="flex gap-2">
          <Input readOnly value={link} className="font-mono text-[11px]" onFocus={(e) => e.currentTarget.select()} />
          <Button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link)
                notify('Link copied')
              } catch {
                notify('Could not reach the clipboard. Select the text and copy it.', 'error')
              }
            }}
          >
            <Copy className="h-3.5 w-3.5" /> Copy
          </Button>
        </div>
        <p className="text-meta text-muted">
          This workspace does not send email. Pass the link on however you normally reach them.
        </p>
      </div>
      <DialogFooter>
        <Button variant="primary" onClick={onClose}>Done</Button>
      </DialogFooter>
    </Dialog>
  )
}

const ROLE_HINT: Record<UserRole, string> = {
  admin: 'Everything, including presets, roles and unlocking descriptors.',
  editor: 'Products, uploads, references, batches and video renders.',
  retoucher: 'Same as editor. Kept separate so the audit trail shows who did what.',
  qa: 'Records approvals and rejections in the review queue. Nothing else.',
  publisher: 'Schedules and unschedules social posts.',
}
