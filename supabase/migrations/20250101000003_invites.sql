-- =====================================================================
-- Signup, invites, and workspace bootstrap
--
-- Supabase's `enable_signup` is a blunt switch: on means anyone with the
-- URL gets an account, off means nobody can sign up at all. Neither works
-- for a studio tool. So signup is left ON and gated in the database
-- instead, where the rule cannot be bypassed by calling the API directly:
--
--   * The first person to sign up claims the workspace as admin.
--   * Everyone after that needs a valid, unexpired, unused invite whose
--     email matches theirs. The role comes from the invite row, never
--     from the client.
--   * Anyone else is rejected before a profile is created.
-- =====================================================================

create table invites (
  id          uuid primary key default gen_random_uuid(),
  email       text not null,
  role        user_role not null default 'editor',
  -- 48 hex characters. The link is the secret, so it has to be unguessable.
  token       text not null unique default encode(gen_random_bytes(24), 'hex'),
  note        text,
  invited_by  uuid references profiles(id),
  expires_at  timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  accepted_by uuid references profiles(id),
  created_at  timestamptz not null default now()
);

create unique index invites_pending_email_idx
  on invites (lower(email)) where accepted_at is null;
create index invites_token_idx on invites(token) where accepted_at is null;

alter table invites enable row level security;

create policy "admin reads invites" on invites for select to authenticated
  using (has_role('admin'));
create policy "admin writes invites" on invites for insert to authenticated
  with check (has_role('admin') and invited_by = auth.uid());
create policy "admin revokes invites" on invites for delete to authenticated
  using (has_role('admin'));

-- ---------------------------------------------------------------------
-- Signup gate. Replaces the permissive version from the initial migration.
-- ---------------------------------------------------------------------
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_invite  invites%rowtype;
  v_token   text := new.raw_user_meta_data->>'invite_token';
  v_role    user_role;
  v_first   boolean;
begin
  -- Serialise the bootstrap check. Without this, two people signing up at the
  -- same instant on a fresh install would both read zero and both become admin.
  perform pg_advisory_xact_lock(hashtext('studio_pipeline_bootstrap'));

  select count(*) = 0 into v_first from profiles;

  if v_first then
    -- Nobody has claimed this workspace yet. Whoever arrives first runs it.
    v_role := 'admin';
  else
    select * into v_invite
      from invites
     where token = v_token
       and lower(email) = lower(new.email)
       and accepted_at is null
       and expires_at > now();

    if v_invite.id is null then
      raise exception 'Signing up needs a valid invite link. Ask an admin for one.'
        using errcode = '42501';
    end if;

    v_role := v_invite.role;
    update invites
       set accepted_at = now(), accepted_by = new.id
     where id = v_invite.id;
  end if;

  insert into public.profiles (id, full_name, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''), v_role);

  insert into public.events (entity, entity_id, action, payload, actor_id)
  values ('profile', new.id,
          case when v_first then 'workspace_claimed' else 'invite_accepted' end,
          jsonb_build_object('role', v_role), new.id);

  return new;
end $$;

-- ---------------------------------------------------------------------
-- Two read-only helpers the signup screen calls before anyone is signed in.
-- SECURITY DEFINER so `anon` can ask these specific questions without
-- being able to read the tables behind them.
-- ---------------------------------------------------------------------

/** Is this a fresh install with no owner yet? */
create or replace function workspace_needs_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select count(*) = 0 from profiles
$$;

/** Look up an invite by token so the form can prefill and show the role. */
create or replace function invite_preview(p_token text)
returns table (email text, role user_role, expires_at timestamptz)
language sql stable security definer set search_path = public as $$
  select i.email, i.role, i.expires_at
    from invites i
   where i.token = p_token
     and i.accepted_at is null
     and i.expires_at > now()
$$;

revoke all on function workspace_needs_owner() from public;
revoke all on function invite_preview(text) from public;
grant execute on function workspace_needs_owner() to anon, authenticated;
grant execute on function invite_preview(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Guard: never let the workspace end up with no admin. Easy to do by
-- accident when an admin demotes themselves, and unrecoverable without
-- database access.
-- ---------------------------------------------------------------------
create or replace function guard_last_admin() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.role = 'admin' and new.role is distinct from 'admin'
     and (select count(*) from profiles where role = 'admin') <= 1 then
    raise exception 'The workspace needs at least one admin. Promote someone else first.';
  end if;
  return new;
end $$;

create trigger profiles_guard_last_admin before update of role on profiles
  for each row execute function guard_last_admin();
