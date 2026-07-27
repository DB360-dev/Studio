import { supabase } from '@/lib/supabase'
import type { Invite, InvitePreview, Profile, UserRole } from '@/types/domain'

/**
 * Is this a fresh install nobody has claimed yet? Called before sign-in, so it
 * goes through a security-definer function rather than reading `profiles`.
 */
export async function workspaceNeedsOwner(): Promise<boolean> {
  const { data, error } = await supabase.rpc('workspace_needs_owner')
  if (error) throw new Error(error.message)
  return Boolean(data)
}

/** Resolve an invite token so the form can prefill the email and show the role. */
export async function previewInvite(token: string): Promise<InvitePreview | null> {
  const { data, error } = await supabase.rpc('invite_preview', { p_token: token })
  if (error) throw new Error(error.message)
  return (data as InvitePreview[])?.[0] ?? null
}

/**
 * The role is deliberately *not* sent from here. `invite_token` is passed
 * through to the signup trigger, which looks the invite up server-side and
 * takes the role from that row. A client cannot ask for a role it wasn't given.
 */
export async function signUp(input: {
  email: string
  password: string
  fullName: string
  inviteToken?: string
}) {
  const { data, error } = await supabase.auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      data: {
        full_name: input.fullName.trim(),
        invite_token: input.inviteToken ?? null,
      },
    },
  })

  if (error) throw new Error(friendlySignupError(error.message))

  // With confirmations off (the default here) signUp returns a live session and
  // the app can go straight in. With them on, it does not — say so rather than
  // silently bouncing back to the sign-in screen.
  return { needsEmailConfirmation: !data.session }
}

export async function signIn(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
  if (error) throw new Error(error.message)
}

/**
 * The database raises a bare Postgres error when the invite check fails, and
 * Supabase wraps it in transport noise. Say what actually went wrong instead.
 */
function friendlySignupError(message: string) {
  const lower = message.toLowerCase()
  if (lower.includes('valid invite')) return 'That invite link is not valid, has expired, or was already used.'
  if (lower.includes('database error saving new user')) {
    return 'That invite link is not valid, has expired, or does not match this email address.'
  }
  if (lower.includes('already registered') || lower.includes('already been registered')) {
    return 'An account already exists for this email. Try signing in instead.'
  }
  if (lower.includes('password')) return 'Password must be at least 8 characters.'
  return message
}

// ---------------------------------------------------------------------------
// Team management — admin only, enforced by RLS
// ---------------------------------------------------------------------------

export async function listMembers() {
  const { data, error } = await supabase
    .from('profiles').select('*').order('created_at')
  if (error) throw new Error(error.message)
  return data as Profile[]
}

export async function listInvites() {
  const { data, error } = await supabase
    .from('invites')
    .select('*')
    .is('accepted_at', null)
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return data as Invite[]
}

export async function createInvite(input: { email: string; role: UserRole; note?: string }) {
  const { data: { user } } = await supabase.auth.getUser()
  const { data, error } = await supabase.from('invites').insert({
    email: input.email.trim().toLowerCase(),
    role: input.role,
    note: input.note?.trim() || null,
    invited_by: user?.id,
  }).select().single()

  if (error) {
    if (error.code === '23505') throw new Error('There is already an open invite for that email.')
    throw new Error(error.message)
  }
  return data as Invite
}

export async function revokeInvite(id: string) {
  const { error } = await supabase.from('invites').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

export async function changeRole(userId: string, role: UserRole) {
  const { error } = await supabase.from('profiles').update({ role }).eq('id', userId)
  if (error) throw new Error(error.message)
}

/** The link an invitee opens. Built from the current origin so it works anywhere. */
export const inviteLink = (token: string) => `${window.location.origin}/join?token=${token}`
