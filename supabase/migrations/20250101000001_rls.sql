-- =====================================================================
-- Row Level Security
-- Rule of thumb: everyone signed in can READ the pipeline.
-- WRITES are gated per role, because who touched what is the audit trail.
-- =====================================================================

create or replace function auth_role() returns user_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid()
$$;

create or replace function has_role(variadic roles user_role[]) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth_role() = any(roles) or auth_role() = 'admin', false)
$$;

alter table profiles      enable row level security;
alter table products      enable row level security;
alter table assets        enable row level security;
alter table presets       enable row level security;
alter table batches       enable row level security;
alter table frames        enable row level security;
alter table reviews       enable row level security;
alter table video_renders enable row level security;
alter table social_posts  enable row level security;
alter table events        enable row level security;

-- profiles
create policy "read all profiles" on profiles for select to authenticated using (true);
create policy "update own profile" on profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid() and role = auth_role());
create policy "admin manages profiles" on profiles for all to authenticated
  using (has_role('admin')) with check (has_role('admin'));

-- products
create policy "read products" on products for select to authenticated using (true);
create policy "editors write products" on products for insert to authenticated
  with check (has_role('editor','retoucher'));
create policy "editors update products" on products for update to authenticated
  using (has_role('editor','retoucher')) with check (has_role('editor','retoucher'));
create policy "admin deletes products" on products for delete to authenticated
  using (has_role('admin'));

-- assets
create policy "read assets" on assets for select to authenticated using (true);
create policy "editors write assets" on assets for insert to authenticated
  with check (has_role('editor','retoucher'));
create policy "editors update assets" on assets for update to authenticated
  using (has_role('editor','retoucher')) with check (has_role('editor','retoucher'));
create policy "editors delete assets" on assets for delete to authenticated
  using (has_role('editor','retoucher'));

-- presets
create policy "read presets" on presets for select to authenticated using (true);
create policy "admin writes presets" on presets for all to authenticated
  using (has_role('admin')) with check (has_role('admin'));

-- batches + frames: created by editors, mutated by the service role (n8n)
create policy "read batches" on batches for select to authenticated using (true);
create policy "editors write batches" on batches for insert to authenticated
  with check (has_role('editor','retoucher'));
create policy "editors update batches" on batches for update to authenticated
  using (has_role('editor','retoucher')) with check (has_role('editor','retoucher'));

create policy "read frames" on frames for select to authenticated using (true);
create policy "editors write frames" on frames for insert to authenticated
  with check (has_role('editor','retoucher'));
create policy "qa updates frames" on frames for update to authenticated
  using (has_role('editor','retoucher','qa')) with check (has_role('editor','retoucher','qa'));

-- reviews: QA only, and always attributed to the caller
create policy "read reviews" on reviews for select to authenticated using (true);
create policy "qa writes reviews" on reviews for insert to authenticated
  with check (has_role('qa') and reviewer_id = auth.uid());

-- renders
create policy "read renders" on video_renders for select to authenticated using (true);
create policy "editors write renders" on video_renders for insert to authenticated
  with check (has_role('editor','retoucher'));
create policy "editors update renders" on video_renders for update to authenticated
  using (has_role('editor','retoucher','qa')) with check (has_role('editor','retoucher','qa'));

-- posts: publishers own scheduling; nothing may be scheduled unapproved
create policy "read posts" on social_posts for select to authenticated using (true);
create policy "publishers write posts" on social_posts for insert to authenticated
  with check (has_role('publisher'));
create policy "publishers update posts" on social_posts for update to authenticated
  using (has_role('publisher')) with check (has_role('publisher'));

-- events are append-only for everyone, readable by everyone
create policy "read events" on events for select to authenticated using (true);
create policy "append events" on events for insert to authenticated
  with check (actor_id = auth.uid());

-- ---------------------------------------------------------------------
-- Guard: a post cannot reference media that QA has not approved.
-- Enforced in the database so no client bug can leak an unapproved asset.
-- ---------------------------------------------------------------------
create or replace function assert_media_approved() returns trigger
language plpgsql as $$
declare ok boolean;
begin
  if new.status = 'draft' then return new; end if;

  if new.video_render_id is not null then
    select decision = 'approved' into ok from video_renders where id = new.video_render_id;
  else
    select decision = 'approved' into ok from frames where id = new.frame_id;
  end if;

  if not coalesce(ok, false) then
    raise exception 'Media must be approved by QA before scheduling';
  end if;
  return new;
end $$;

create trigger posts_require_approval before insert or update on social_posts
  for each row execute function assert_media_approved();

-- ---------------------------------------------------------------------
-- Guard: once a descriptor is locked, only an admin may unlock or edit it.
-- RLS alone cannot express this — it needs to compare old and new rows.
-- ---------------------------------------------------------------------
create or replace function guard_descriptor_lock() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.descriptor_locked and auth_role() is distinct from 'admin' then
    if new.descriptor is distinct from old.descriptor
       or new.descriptor_locked is distinct from old.descriptor_locked then
      raise exception 'The descriptor is locked. Ask an admin to unlock it.';
    end if;
  end if;
  return new;
end $$;

create trigger products_guard_lock before update on products
  for each row execute function guard_descriptor_lock();
