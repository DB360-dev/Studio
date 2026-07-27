-- =====================================================================
-- Studio Pipeline — core schema
-- Shot intake -> retouch -> product-locked generation -> QA -> video -> publish
-- =====================================================================

create extension if not exists "pgcrypto";
create extension if not exists "pg_trgm";

-- ---------- enums ----------------------------------------------------
create type user_role         as enum ('admin','editor','retoucher','qa','publisher');
create type product_stage     as enum ('intake','retouching','ready','generating','review','approved','published','archived');
create type asset_kind        as enum ('raw','retouched','reference');
create type batch_status      as enum ('draft','queued','running','partial','succeeded','failed','cancelled');
create type frame_status      as enum ('queued','running','succeeded','failed','skipped');
create type review_decision   as enum ('approved','rejected','changes_requested');
create type subject_type      as enum ('frame','video_render','social_post');
create type render_status     as enum ('queued','rendering','ready','failed');
create type post_status       as enum ('draft','scheduled','publishing','published','failed');
create type social_platform   as enum ('instagram','tiktok','facebook','youtube_shorts','pinterest');
create type preset_axis       as enum ('pose','scene','wardrobe','lighting','camera','model');

-- ---------- people ---------------------------------------------------
create table profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null default '',
  role        user_role not null default 'editor',
  avatar_url  text,
  created_at  timestamptz not null default now()
);

-- ---------- products -------------------------------------------------
create table products (
  id            uuid primary key default gen_random_uuid(),
  sku           text not null unique,
  name          text not null,
  brand         text,
  category      text not null default 'footwear',
  colorway      text,
  stage         product_stage not null default 'intake',

  -- The immutable truth about the product. Written once, then frozen.
  -- Every generation prompt embeds this verbatim so the shoe never drifts.
  descriptor        text,
  descriptor_locked boolean not null default false,
  locked_at         timestamptz,
  locked_by         uuid references profiles(id),

  created_by  uuid references profiles(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index products_stage_idx on products(stage);
-- Product search is ILIKE '%term%', which only a trigram index can serve.
create index products_search_idx on products using gin ((sku || ' ' || name || ' ' || coalesce(brand,'')) gin_trgm_ops);

-- ---------- assets ---------------------------------------------------
create table assets (
  id            uuid primary key default gen_random_uuid(),
  product_id    uuid not null references products(id) on delete cascade,
  kind          asset_kind not null,
  bucket        text not null,
  path          text not null,
  width         int,
  height        int,
  bytes         bigint,
  checksum      text,
  -- Reference assets are the ones fed to the model on every single call.
  is_reference  boolean not null default false,
  angle         text,              -- 'three-quarter' | 'side' | 'top' | 'sole' | 'detail'
  notes         text,
  uploaded_by   uuid references profiles(id),
  created_at    timestamptz not null default now(),
  unique (bucket, path)
);
create index assets_product_idx on assets(product_id, kind);

-- ---------- prompt presets (the randomisable axes) -------------------
create table presets (
  id        uuid primary key default gen_random_uuid(),
  axis      preset_axis not null,
  label     text not null,
  fragment  text not null,     -- prompt text injected for this axis
  weight    int  not null default 1 check (weight between 1 and 10),
  active    boolean not null default true,
  created_at timestamptz not null default now()
);
create index presets_axis_idx on presets(axis) where active;

-- ---------- generation batches ---------------------------------------
create table batches (
  id              uuid primary key default gen_random_uuid(),
  product_id      uuid not null references products(id) on delete cascade,
  name            text not null,
  model           text not null,
  frame_count     int  not null check (frame_count between 1 and 64),
  base_seed       bigint not null,
  status          batch_status not null default 'draft',

  -- Snapshot of the locked descriptor + reference set at dispatch time.
  -- Reproducibility: a batch can always be re-run byte-identically.
  descriptor_snapshot text not null default '',
  reference_asset_ids uuid[] not null default '{}',
  negative_prompt     text not null default '',
  axes                preset_axis[] not null default '{pose,scene,wardrobe}',

  created_by  uuid references profiles(id),
  dispatched_at timestamptz,
  finished_at   timestamptz,
  error         text,
  created_at    timestamptz not null default now()
);
create index batches_product_idx on batches(product_id, created_at desc);
create index batches_status_idx on batches(status) where status in ('queued','running');

-- ---------- individual frames ----------------------------------------
create table frames (
  id            uuid primary key default gen_random_uuid(),
  batch_id      uuid not null references batches(id) on delete cascade,
  product_id    uuid not null references products(id) on delete cascade,
  frame_no      int  not null,
  seed          bigint not null,
  status        frame_status not null default 'queued',

  prompt        text not null default '',
  axis_choices  jsonb not null default '{}'::jsonb,  -- { pose: {...}, scene: {...} }

  bucket        text,
  path          text,
  provider_meta jsonb,
  latency_ms    int,
  cost_usd      numeric(10,5),
  error         text,

  -- QA rollup, denormalised for fast queue queries
  decision      review_decision,
  fidelity      int check (fidelity between 1 and 5),

  created_at    timestamptz not null default now(),
  unique (batch_id, frame_no)
);
create index frames_batch_idx on frames(batch_id, frame_no);
create index frames_queue_idx on frames(status, decision) where status = 'succeeded';

-- ---------- reviews (append-only audit of QA calls) ------------------
create table reviews (
  id           uuid primary key default gen_random_uuid(),
  subject      subject_type not null,
  subject_id   uuid not null,
  reviewer_id  uuid not null references profiles(id),
  decision     review_decision not null,
  fidelity     int check (fidelity between 1 and 5),
  notes        text,
  created_at   timestamptz not null default now()
);
create index reviews_subject_idx on reviews(subject, subject_id, created_at desc);

-- ---------- video renders --------------------------------------------
create table video_renders (
  id            uuid primary key default gen_random_uuid(),
  product_id    uuid not null references products(id) on delete cascade,
  name          text not null,
  frame_ids     uuid[] not null default '{}',
  template      text not null default 'walk-cycle',
  aspect_ratio  text not null default '9:16',
  duration_s    numeric(5,2) not null default 8,
  status        render_status not null default 'queued',
  bucket        text,
  path          text,
  poster_path   text,
  decision      review_decision,
  created_by    uuid references profiles(id),
  created_at    timestamptz not null default now(),
  finished_at   timestamptz,
  error         text
);
create index renders_product_idx on video_renders(product_id, created_at desc);

-- ---------- social posts ---------------------------------------------
create table social_posts (
  id               uuid primary key default gen_random_uuid(),
  product_id       uuid not null references products(id) on delete cascade,
  video_render_id  uuid references video_renders(id) on delete set null,
  frame_id         uuid references frames(id) on delete set null,
  platform         social_platform not null,
  caption          text not null default '',
  hashtags         text[] not null default '{}',
  scheduled_for    timestamptz,
  status           post_status not null default 'draft',
  external_id      text,
  published_at     timestamptz,
  error            text,
  created_by       uuid references profiles(id),
  created_at       timestamptz not null default now(),
  constraint post_has_media check (video_render_id is not null or frame_id is not null)
);
create index posts_schedule_idx on social_posts(status, scheduled_for);

-- ---------- event log -------------------------------------------------
create table events (
  id          bigserial primary key,
  entity      text not null,
  entity_id   uuid,
  action      text not null,
  payload     jsonb not null default '{}'::jsonb,
  actor_id    uuid references profiles(id),
  created_at  timestamptz not null default now()
);
create index events_entity_idx on events(entity, entity_id, created_at desc);

-- ---------- triggers --------------------------------------------------
create or replace function touch_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create trigger products_touch before update on products
  for each row execute function touch_updated_at();

-- New auth user -> profile row
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- Frame decision rollup -> keep frames.decision in sync with latest review
create or replace function apply_review_to_subject() returns trigger
language plpgsql as $$
begin
  if new.subject = 'frame' then
    update frames set decision = new.decision, fidelity = new.fidelity where id = new.subject_id;
  elsif new.subject = 'video_render' then
    update video_renders set decision = new.decision where id = new.subject_id;
  end if;
  return new;
end $$;

create trigger reviews_apply after insert on reviews
  for each row execute function apply_review_to_subject();

-- Batch rollup: when every frame settles, settle the batch
create or replace function roll_up_batch() returns trigger
language plpgsql as $$
declare total int; done int; failed int;
begin
  select count(*), count(*) filter (where status in ('succeeded','failed','skipped')),
         count(*) filter (where status = 'failed')
    into total, done, failed
  from frames where batch_id = new.batch_id;

  if done = total then
    update batches
       set status = case when failed = total then 'failed'
                         when failed > 0     then 'partial'
                         else 'succeeded' end,
           finished_at = now()
     where id = new.batch_id and status <> 'cancelled';
  end if;
  return new;
end $$;

create trigger frames_rollup after update of status on frames
  for each row execute function roll_up_batch();
