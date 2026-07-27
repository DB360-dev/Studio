# Data model

```
profiles ──┐
           │
products ──┼── assets            raw / retouched shots; starred ones are references
           │
           ├── batches ── frames  one row per generated image
           │                │
           │                └──── reviews (append-only)
           │
           ├── video_renders ──── reviews
           │        │
           └────────┴── social_posts
events                            audit log for anything worth replaying
```

## The tables that carry the design

**`products.descriptor` + `descriptor_locked`**
The frozen description of the product. Once locked, every batch snapshots it
into `batches.descriptor_snapshot`, so unlocking and editing later never
rewrites history.

**`assets.is_reference`**
Which retouched shots get attached to every model call. Three to five angles.

**`presets`**
The randomisation vocabulary, one row per line of prompt text, grouped by axis
and weighted. Editing prompts means inserting rows, not deploying code.

**`batches.base_seed` + `frames.seed`**
`frames.seed = base_seed + frame_no`. The edge function seeds a deterministic
PRNG with it, so a batch's pose and scene picks reproduce exactly. Re-running a
seed is how you get the same set back.

**`frames.axis_choices`**
JSONB record of which preset won each axis for this frame. Makes the query in
INSTRUCTIONS §8 possible — finding which poses correlate with fidelity loss.

**`reviews`**
Append-only. A trigger writes the latest decision back to `frames.decision` and
`video_renders.decision`, so the fast queue query and the full history can never
disagree.

## Constraints that are enforced in the database

| Rule | Mechanism |
|---|---|
| A post's media must be QA-approved | `assert_media_approved()` trigger on `social_posts` |
| A batch settles only when all frames settle | `roll_up_batch()` trigger on `frames` |
| QA can only write reviews attributed to itself | RLS `with check (reviewer_id = auth.uid())` |
| Only publishers schedule posts | RLS on `social_posts` |
| Only admins edit presets | RLS on `presets` |

These live in Postgres rather than the client on purpose: they hold no matter
which client calls, including n8n with the service role.
