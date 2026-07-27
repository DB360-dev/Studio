# Studio Pipeline

Product shots in, approved campaign assets out.

React + Supabase + n8n + OpenRouter. Full setup and architecture notes are in
**[INSTRUCTIONS.md](./INSTRUCTIONS.md)**.

```bash
npm install
cp .env.example .env                       # fill in Supabase URL + anon key
cp supabase/.env.example supabase/.env     # fill in OpenRouter + n8n secrets
supabase db reset                          # schema, RLS, buckets, presets
supabase functions deploy dispatch-batch generate-image n8n-callback
npm run dev
```

Then open **<http://localhost:5173/join>** to claim the workspace — the first
account created becomes the admin. After that, signup is invite-only; send links
from the Team screen.

Finally, import the three workflows from `n8n/workflows/` and activate them.

## What it does

Photographers shoot a product on white. Retouchers clean it up. The app then
regenerates that exact product on human models — varying pose, scene, wardrobe
and lighting while holding the product itself fixed — cuts approved frames into
video, and posts to social once QA signs off.

The mechanism that keeps the product from drifting is the **locked descriptor**:
written once per product, frozen, and quoted verbatim in every generation
prompt, alongside the starred reference images.

## Layout

```
src/                React app — features/, components/, lib/
supabase/
  migrations/       schema, RLS, storage buckets
  functions/        dispatch-batch, generate-image, n8n-callback
  seed.sql          starter preset library
n8n/workflows/      generation, video render, publishing
```
