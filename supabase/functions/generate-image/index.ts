/**
 * POST /functions/v1/generate-image  { frameId }
 *
 * Renders one frame synchronously. n8n calls this per frame, and the UI calls
 * it directly to retry a single failure without re-running a whole batch.
 * Accepts either a signed-in user JWT or the n8n shared secret.
 */
import { createClient } from 'jsr:@supabase/supabase-js@2'
import { cors, json, fail } from '../_shared/cors.ts'
import { generateImage, dataUrlToBytes } from '../_shared/openrouter.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )

  let frameId: string | undefined
  try {
    const fromWorkflow = req.headers.get('x-pipeline-secret') === Deno.env.get('N8N_SHARED_SECRET')
    if (!fromWorkflow) {
      const userClient = createClient(
        Deno.env.get('SUPABASE_URL')!,
        Deno.env.get('SUPABASE_ANON_KEY')!,
        { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } },
      )
      const { data: { user } } = await userClient.auth.getUser()
      if (!user) return fail('Not authorised', 401)
    }

    const body = await req.json()
    frameId = body.frameId
    if (!frameId) return fail('frameId is required')

    const { data: frame } = await admin
      .from('frames').select('*, batches(model, reference_asset_ids)').eq('id', frameId).single()
    if (!frame) return fail('Frame not found', 404)

    await admin.from('frames').update({ status: 'running', error: null }).eq('id', frameId)

    // Re-sign references at call time; URLs from dispatch may have expired.
    const { data: refs } = await admin
      .from('assets').select('bucket, path')
      .in('id', frame.batches.reference_asset_ids ?? [])

    const referenceUrls: string[] = []
    for (const r of refs ?? []) {
      const { data } = await admin.storage.from(r.bucket).createSignedUrl(r.path, 900)
      if (data?.signedUrl) referenceUrls.push(data.signedUrl)
    }

    const { image, raw, latencyMs } = await generateImage({
      prompt: frame.prompt,
      referenceUrls,
      model: frame.batches.model,
    })

    const ext = image.mimeType.split('/')[1] ?? 'png'
    const path = `${frame.product_id}/${frame.batch_id}/${String(frame.frame_no).padStart(3, '0')}.${ext}`

    const { error: upErr } = await admin.storage
      .from('generated')
      .upload(path, dataUrlToBytes(image.dataUrl), { contentType: image.mimeType, upsert: true })
    if (upErr) throw new Error(`Upload failed: ${upErr.message}`)

    await admin.from('frames').update({
      status: 'succeeded', bucket: 'generated', path,
      provider_meta: raw, latency_ms: latencyMs, error: null,
    }).eq('id', frameId)

    return json({ frameId, path, latencyMs })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Generation failed'
    if (frameId) {
      await admin.from('frames').update({ status: 'failed', error: message }).eq('id', frameId)
    }
    return fail(message, 500, { frameId })
  }
})
