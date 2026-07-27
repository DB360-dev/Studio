# Writing descriptors

The descriptor is the only part of the prompt that never changes. Everything
about product fidelity comes down to how well it is written.

## What goes in

Only properties that are true of the product in every photograph ever taken of
it:

- Silhouette and construction — "low-top", "seven eyelet pairs", "foxing tape"
- Materials, by name — "full-grain leather", "suede", "gum rubber"
- Colour blocking, by panel — which colour is on which part
- Logo — placement, size, treatment, orientation
- Hardware — eyelets, zips, buckles: material and finish
- Distinguishing details — stitch colour, seam positions, tread pattern

## What stays out

Anything the randomiser owns. If it appears in a preset, it must not appear in
the descriptor:

- Pose, stance, motion
- Background, location, time of day
- Lighting, shadows
- Wardrobe, model, styling
- Camera, lens, framing

Putting "walking on a city street" in the descriptor removes the app's ability
to vary it, and pins every frame in the collection to one scene.

## Weak versus strong

> Weak: White leather sneaker with a navy heel and gum sole.

Six words the model can interpret ten ways. Which white? How much navy? Where
does it start?

> Strong: Low-top sneaker in white full-grain leather with a perforated toe box.
> Navy suede heel counter wrapping from the collar to the midsole, meeting the
> white upper at a curved seam above the arch. Gum rubber outsole with a
> herringbone tread and a cream foxing tape. Flat white cotton laces, seven
> eyelet pairs, silver metal eyelets. Debossed wordmark on the lateral heel,
> 12mm tall, reading horizontally.

Every clause removes a degree of freedom. That is the whole job.

## Calibrating

Run a 4-frame test batch before a 24-frame one. Open each frame in the inspector
and compare against the reference. If something drifts, the fix is almost always
a missing sentence in the descriptor, not a different model.

Track it:

```sql
select p.sku, round(avg(f.fidelity), 2) fidelity, count(*) n
from frames f join products p on p.id = f.product_id
where f.fidelity is not null
group by p.sku order by fidelity;
```

Products at the bottom of that list have descriptors that need work.
