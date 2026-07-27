# Studio Pipeline

Product shots in, approved campaign assets out.

A production tool for a photo studio that shoots products on white, retouches
them, regenerates them on human models with AI, cuts the results into video, and
posts to social once QA signs off.

**Stack:** React 18 + TypeScript + Vite · Supabase (Postgres, Auth, Storage,
Edge Functions) · n8n · OpenRouter.

---

## 1. The problem this solves

The manual version of this workflow loses two things: **product fidelity** and
**provenance**.

Fidelity goes because the shoe is described slightly differently every time
someone types a prompt. Ten prompts produce eleven shoes.

Provenance goes because nobody can say which prompt, which reference, and which
model produced the image that went live.

The app fixes both with one mechanism: **the locked descriptor**.

```
Written once per product ──▶ frozen ──▶ quoted verbatim in every frame
                                        of every batch, forever
```

Around that fixed block, the app randomises the things that *should* vary —
pose, scene, wardrobe, lighting, camera, model — from a preset library, driven
by a seed. Same seed, same picks, every time.

```
┌─────────────────── PROMPT ───────────────────┐
│ PRODUCT (must not change)  ← locked, frozen  │
│ PRODUCT RULES              ← constant        │
│ MODEL / POSE / WARDROBE    ← randomised      │
│ SCENE / LIGHTING / CAMERA  ← randomised      │
│ OUTPUT / AVOID             ← constant        │
└──────────────────────────────────────────────┘
        +  reference images attached on every call
```

---

## 2. Pipeline

```
Intake ─▶ Retouch ─▶ Locked ─▶ Generate ─▶ Review ─▶ Approved ─▶ Published
  │          │          │          │          │          │           │
 raw       masters   descriptor  contact    fidelity   video      n8n posts
 shots     starred    frozen      sheet     scored      cut       to social
           as refs
```

Each stage maps to a screen. Work cannot skip a step — the database enforces the
two that matter:

- A batch cannot dispatch unless the descriptor is locked **and** at least one
  reference is starred.
- A post cannot be scheduled unless QA marked its media `approved`. This is a
  Postgres trigger, not a client check, so no bug in the UI can leak an
  unapproved asset to a live account.

---

## 3. Architecture

```
┌──────────────┐        ┌────────────────────┐        ┌──────────────┐
│   Browser    │───────▶│  Supabase Postgres │◀───────│     n8n      │
│  React SPA   │  RLS   │  + Storage + Auth  │ service│  workflows   │
└──────┬───────┘        └─────────┬──────────┘  role  └──────┬───────┘
       │                          │                          │
       │ invoke                   │ realtime                 │ calls
       ▼                          ▼                          ▼
┌──────────────────────────────────────────────────────────────────┐
│                      Edge Functions (Deno)                        │
│  dispatch-batch   expand frames, compose prompts, hand to n8n     │
│  generate-image   one frame: OpenRouter ▶ storage ▶ status        │
│  n8n-callback     workflow reports render/post results back       │
└──────────────────────────────┬───────────────────────────────────┘
                               ▼
                        OpenRouter API
```

**The OpenRouter key lives only in edge function env.** It is never bundled,
never sent to the browser, never stored in a `VITE_` variable. Same for platform
tokens — those live in n8n credentials.

### Why the work is split this way

| Concern | Where | Why there |
|---|---|---|
| Prompt composition, seed expansion | Edge function | Deterministic and trusted. A client could tamper with the locked descriptor. |
| The OpenRouter call | Edge function | Keeps the key server-side. |
| Fan-out, pacing, retries | n8n | Long-running work with rate limits. An edge function would time out on a 24-frame batch. |
| Video rendering | n8n | Minutes-long, needs its own compute. |
| Social publishing | n8n | Platform tokens and OAuth refresh belong in one place. |
| Authorisation | Postgres RLS | Enforced regardless of which client calls. |

### Frontend layout

```
src/
├─ app/            providers, router, shell — wiring only
├─ components/
│  ├─ ui/          Button, Field, Dialog, Status, Toast, Card
│  └─ common/      PageHeader, DataTable, EmptyState, AssetImage
├─ features/       one folder per domain area, each with:
│  │                 api.ts     — Supabase calls, no React
│  │                 hooks.ts   — TanStack Query wrappers
│  │                 *Page.tsx  — routed screens
│  │                 *.tsx      — feature components
│  ├─ auth/  products/  assets/  generation/
│  └─ review/  videos/  publishing/  dashboard/
├─ lib/            supabase, storage, constants, queryKeys, utils
├─ types/          domain types
└─ styles/         one CSS file, tokens live in tailwind.config.js
```

The rule: **`api.ts` never imports React, components never call Supabase
directly.** Every data path goes `component → hook → api → supabase`. That is
what makes the cache invalidation in `lib/queryKeys.ts` reliable.

---

## 4. Setup

### Prerequisites

- Node 20+
- [Supabase CLI](https://supabase.com/docs/guides/cli)
- An n8n instance (cloud or self-hosted)
- An OpenRouter account with credit

### Step 1 — Install

```bash
npm install
cp .env.example .env
cp supabase/.env.example supabase/.env
```

### Step 2 — Database

**Local:**

```bash
supabase start
supabase db reset          # runs migrations + seed.sql
```

**Hosted:**

```bash
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
psql "$DATABASE_URL" -f supabase/seed.sql
```

This creates the schema, RLS policies, the four storage buckets (`raw`,
`masters`, `generated`, `renders`, all private), and ~30 starter presets.

### Step 3 — Fill in the environment

`.env` (browser — safe to expose, RLS is the real gate):

```
VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

`supabase/.env` (server only — **never** prefix these with `VITE_`):

```
OPENROUTER_API_KEY=sk-or-v1-...
OPENROUTER_MODEL=google/gemini-2.5-flash-image-preview
N8N_WEBHOOK_BASE=https://n8n.your-domain.com/webhook
N8N_SHARED_SECRET=<openssl rand -hex 32>
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

> **Model IDs move.** Check <https://openrouter.ai/models?modality=text+image->
> for what is live and what image editing costs today. The model is a dropdown
> in the batch dialog and an env default, so switching is a config change.

### Step 4 — Deploy the edge functions

```bash
supabase functions deploy dispatch-batch
supabase functions deploy generate-image
supabase functions deploy n8n-callback

supabase secrets set --env-file supabase/.env
```

### Step 5 — Import the workflows

In n8n: **Workflows → Import from file**, once for each file in
`n8n/workflows/`. Then set these n8n environment variables (or convert them to
credentials, which is better):

```
SUPABASE_URL
SUPABASE_SERVICE_ROLE_KEY
PIPELINE_SHARED_SECRET     # must equal N8N_SHARED_SECRET
```

Activate all three. Copy the production webhook URL from workflow 01 and confirm
it matches `N8N_WEBHOOK_BASE` + `/batch-dispatch`.

Workflows 02 and 03 ship with the renderer and platform-publish nodes stubbed —
they are marked in the node names. Wire those to whatever you use.

### Step 6 — Run, then claim the workspace

```bash
npm run dev          # http://localhost:5173
```

Open <http://localhost:5173/join>. Because no profile exists yet, this screen
lets you create the first account and makes it **admin**. The moment that
account exists, the screen closes itself and everyone else needs an invite.

No SQL, no dashboard poking. If you would rather do it by hand anyway, create
the user in Supabase Dashboard → Authentication and set the role directly:

```sql
update profiles set role = 'admin' where id = '<user-uuid>';
```

---

## 5. Access and roles

### How signing up works

Supabase's `enable_signup` is a blunt switch — on means anyone with the URL gets
an account, off means nobody can sign up at all. Neither fits a studio tool
where an `editor` can delete assets and spend OpenRouter credit.

So signup is left **on** at the Supabase level and gated in the database
instead, in `handle_new_user()`:

```
POST /auth/v1/signup
        │
        ▼
  handle_new_user() trigger
        │
        ├─ no profiles exist?  ─────────▶ role = admin      (workspace claimed)
        │
        ├─ valid invite whose email
        │  matches, unexpired, unused? ─▶ role = invite.role (invite accepted)
        │
        └─ otherwise ───────────────────▶ raise exception    (signup rejected)
```

Two properties matter here:

- **The role never comes from the client.** The browser sends an invite *token*;
  the trigger looks up the row and reads the role off it. Someone calling the
  auth API directly with `role: 'admin'` in the metadata gets ignored.
- **The token alone is not enough.** The signup email must match the invited
  email, so a leaked link cannot be redeemed by someone else.

The bootstrap check takes a transaction-level advisory lock, so two people
signing up in the same instant on a fresh install cannot both become admin.

### Inviting people

**Team** in the sidebar (admins only) → Invite someone. Pick a role, get a link:

```
https://your-app.com/join?token=<48 hex characters>
```

Links last **seven days**, work **once**, and are tied to the email you entered.
This workspace does not send email — copy the link and send it however you
normally reach people. Open invites can be revoked from the same screen.

### Roles

Read is open to everyone signed in. Writes are gated.

| Role | Can do |
|---|---|
| `editor` | Products, uploads, references, batches, renders |
| `retoucher` | Same as editor — separate for audit trail |
| `qa` | Record approvals and rejections. Nothing else. |
| `publisher` | Schedule and unschedule posts |
| `admin` | Everything, plus presets, roles, invites and unlocking descriptors |

Change someone's role from the Team screen. A trigger stops you removing the
last admin, since that is unrecoverable without database access.

### Routes

| Route | Who |
|---|---|
| `/signin` | Anyone. Signed-in users are redirected to the dashboard. |
| `/join` | Fresh install only — claim the workspace as admin. |
| `/join?token=…` | Invitee. Email is fixed, role comes from the invite. |
| everything else | Signed in. Unauthenticated visits bounce to `/signin` and return after. |

---

## 6. Daily use

**Getting people in**

Team → Invite someone, pick their role, copy the link, send it. They set their
own password. Roles can be changed later from the same screen.

**Setting up a product**

1. Products → Add product (SKU, name, colourway).
2. Upload raw shots. Upload the Photoshop exports under Retouched.
3. Star 3–5 retouched shots as references — three-quarter, side, and a logo
   detail works well.
4. Write the descriptor. Only what must never change: shape, materials, colour
   blocking, logo, hardware, stitching. **No pose, no background, no lighting.**
5. Lock it. The product moves to `ready`.

**Generating**

Generate shots → pick frame count, tick the axes to randomise, choose a model,
hit go. The contact sheet fills in live over realtime; failed frames retry
individually without re-running the batch.

**Reviewing**

Review queue puts the reference master beside the generated frame. Score
fidelity 1–5, then approve or reject. Keyboard: `A` approve, `R` reject, `1`–`5`
fidelity. It is built for working through fifty frames in a sitting.

**Video and posting**

Videos → New render, pick approved frames in order. Publishing → Schedule post,
approved renders only.

---

## 7. Cost control

At roughly $0.03–0.10 per generated image, a 24-frame batch runs about $1–2.

- Test the descriptor with a 4-frame batch before running 24.
- Weight presets rather than adding near-duplicates. Weight `3` appears roughly
  three times as often as weight `1`.
- Reuse a seed to reproduce a set exactly instead of regenerating blind.
- `frames.cost_usd` and `latency_ms` are recorded per frame — query them:

```sql
select b.name, count(*) frames,
       round(sum(f.cost_usd), 2) spend,
       round(avg(f.latency_ms)) avg_ms,
       count(*) filter (where f.decision = 'approved') approved
from frames f join batches b on b.id = f.batch_id
group by b.name order by spend desc;
```

That last column is the one to watch. A low approval rate means the descriptor
is too loose, not that the model is bad.

---

## 8. Tuning fidelity

If the product drifts between frames, in order of effect:

1. **Add reference angles.** One reference is not enough. Three to five,
   including a tight logo detail, makes the biggest difference.
2. **Make the descriptor more specific.** "Navy heel counter" is weak.
   "Navy suede heel counter with a 12mm debossed wordmark on the lateral side"
   is strong. Name measurements, seam positions, eyelet counts.
3. **Cut the axes.** Randomising six things at once gives the model more room to
   improvise. Start with pose + scene only.
4. **Try a different model.** Image-editing-capable models hold reference
   fidelity better than pure text-to-image ones.
5. **Reject hard.** A 3/5 that ships teaches nobody anything. The fidelity
   scores are there so you can find out which presets correlate with drift:

```sql
select f.axis_choices->'pose'->>'label' as pose,
       round(avg(f.fidelity), 2) as avg_fidelity,
       count(*) as n
from frames f where f.fidelity is not null
group by 1 order by avg_fidelity;
```

---

## 9. Scripts

```bash
npm run dev          # dev server
npm run build        # typecheck + production build
npm run typecheck    # types only
npm run db:reset     # wipe and re-migrate local database
npm run db:types     # regenerate types from the local schema
npm run fn:serve     # run edge functions locally
```

---

## 10. Things worth knowing

**Unlocking a descriptor does not change past batches.** Each batch snapshots
the descriptor at dispatch, so a frame generated in March still shows the March
text in its inspector. That is deliberate — it is the audit trail.

**Storage buckets are private.** Every image in the UI is a signed URL, cached
in memory for 55 minutes. `lib/storage.ts` handles this; don't bypass it.

**Realtime only runs while a batch is live.** `useFrameSubscription` takes an
`active` flag. A 24-frame batch would otherwise mean hundreds of polling
requests.

**The `reviews` table is append-only.** Decisions write back to `frames` and
`video_renders` through a trigger, so the rollup and the history can never
disagree.

**Route-level code splitting is on.** A publisher who only opens the scheduling
screen never downloads the review queue.

**Signup is gated in Postgres, not the UI.** Deleting the join screen would not
close signup, and neither would a bug in it open signup. The rule lives in
`handle_new_user()` where it applies to every caller, including someone hitting
the auth API directly with curl.

---

## 11. Where to extend

- **Automated fidelity scoring.** Add a vision-model check between generation
  and the QA queue that scores product similarity against the reference and
  auto-rejects anything below threshold. That is the single highest-value
  addition — it would cut the QA queue by most of its volume.
- **Caption generation.** A text model over the product descriptor plus the
  frame's axis choices.
- **Approval rate per preset.** The query in §8 belongs on the dashboard.
- **Multi-tenant.** Add an `org_id` to every table and one clause to each RLS
  policy if you plan to run this for more than one studio.
