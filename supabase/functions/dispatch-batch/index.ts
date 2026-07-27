/**
 * POST /functions/v1/dispatch-batch  { batchId }
 *
 * Called by the browser. Does the deterministic work that must not be
 * client-side (seed expansion, prompt composition, descriptor snapshot),
 * writes one `frames` row per requested frame, then hands the batch to n8n.
 *
 * n8n owns the slow part: fan-out, retries, rate limits, callback.
 */
import { createClient } from 'jsr:@supabase/supabase-js@2'
import { cors, json, fail } from '../_shared/cors.ts'
import { buildPrompt, mulberry32, pickWeighted, DEFAULT_NEGATIVE } from '../_shared/prompt.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  try {
    const authHeader = req.headers.get('Authorization') ?? ''
    const userClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } },
    )
    const { data: { user } } = await userClient.auth.getUser()
    if (!user) return fail('Sign in to dispatch a batch', 401)

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    )

    const { batchId } = await req.json()
    if (!batchId) return fail('batchId is required')

    const { data: batch, error: batchErr } = await admin
      .from('batches').select('*, products(*)').eq('id', batchId).single()
    if (batchErr || !batch) return fail('Batch not found', 404)
    if (batch.status !== 'draft') return fail(`Batch is already ${batch.status}`, 409)

    const product = batch.products
    if (!product?.descriptor_locked || !product.descriptor) {
      return fail('Lock the product descriptor before generating', 422)
    }

    // Reference set: the retouched masters that pin the product's identity.
    const { data: refs } = await admin
      .from('assets').select('id, bucket, path')
      .eq('product_id', batch.product_id).eq('is_reference', true)
    if (!refs?.length) return fail('Mark at least one retouched asset as a reference', 422)

    const referenceUrls: string[] = []
    for (const r of refs) {
      const { data } = await admin.storage.from(r.bucket).createSignedUrl(r.path, 60 * 60 * 6)
      if (data?.signedUrl) referenceUrls.push(data.signedUrl)
    }

    // Presets grouped by the axes this batch randomises.
    const { data: presets } = await admin
      .from('presets').select('*').eq('active', true).in('axis', batch.axes)

    const grouped = new Map<string, typeof presets>()
    for (const p of presets ?? []) {
      const list = grouped.get(p.axis) ?? []
      list.push(p)
      grouped.set(p.axis, list)
    }
    for (const axis of batch.axes) {
      if (!grouped.get(axis)?.length) return fail(`No active presets for axis "${axis}"`, 422)
    }

    // Expand frames. seed = base_seed + frame_no keeps the batch reproducible.
    const rows = []
    for (let i = 0; i < batch.frame_count; i++) {
      const seed = Number(batch.base_seed) + i
      const rand = mulberry32(seed)
      const choices = batch.axes.map((axis: string) => {
        const chosen = pickWeighted(grouped.get(axis)!, rand)
        return { axis, id: chosen.id, label: chosen.label, fragment: chosen.fragment }
      })

      rows.push({
        batch_id: batch.id,
        product_id: batch.product_id,
        frame_no: i + 1,
        seed,
        status: 'queued',
        prompt: buildPrompt({
          descriptor: product.descriptor,
          choices,
          negative: batch.negative_prompt || DEFAULT_NEGATIVE,
        }),
        axis_choices: Object.fromEntries(choices.map((c) => [c.axis, { id: c.id, label: c.label }])),
      })
    }

    const { error: insErr } = await admin.from('frames').insert(rows)
    if (insErr) return fail(`Could not queue frames: ${insErr.message}`, 500)

    await admin.from('batches').update({
      status: 'queued',
      dispatched_at: new Date().toISOString(),
      descriptor_snapshot: product.descriptor,
      reference_asset_ids: refs.map((r) => r.id),
      model: batch.model || Deno.env.get('OPENROUTER_MODEL'),
    }).eq('id', batch.id)

    // Hand off. n8n pulls the queued frames itself; we pass only the pointer
    // plus short-lived reference URLs so it never needs storage credentials.
    const hook = `${Deno.env.get('N8N_WEBHOOK_BASE')}/batch-dispatch`
    const hookRes = await fetch(hook, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-pipeline-secret': Deno.env.get('N8N_SHARED_SECRET') ?? '',
      },
      body: JSON.stringify({
        batchId: batch.id,
        productId: batch.product_id,
        sku: product.sku,
        model: batch.model,
        frameCount: batch.frame_count,
        referenceUrls,
      }),
    })

    if (!hookRes.ok) {
      await admin.from('batches')
        .update({ status: 'failed', error: `n8n returned ${hookRes.status}` })
        .eq('id', batch.id)
      return fail('Workflow did not accept the batch', 502)
    }

    await admin.from('products').update({ stage: 'generating' }).eq('id', batch.product_id)

    await admin.from('events').insert({
      entity: 'batch', entity_id: batch.id, action: 'dispatched',
      payload: { frames: rows.length, model: batch.model }, actor_id: user.id,
    })

    return json({ batchId: batch.id, framesQueued: rows.length })
  } catch (err) {
    return fail(err instanceof Error ? err.message : 'Unexpected error', 500)
  }
})
