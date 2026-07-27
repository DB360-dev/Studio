/**
 * POST /functions/v1/n8n-callback
 * Workflow -> app. Authenticated by shared secret, not by a user session.
 *
 * { event: 'render.ready',  renderId, path, posterPath }
 * { event: 'render.failed', renderId, error }
 * { event: 'post.published', postId, externalId }
 * { event: 'post.failed',    postId, error }
 */
import { createClient } from 'jsr:@supabase/supabase-js@2'
import { cors, json, fail } from '../_shared/cors.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  if (req.headers.get('x-pipeline-secret') !== Deno.env.get('N8N_SHARED_SECRET')) {
    return fail('Not authorised', 401)
  }

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )

  const body = await req.json()
  const now = new Date().toISOString()

  switch (body.event) {
    case 'render.ready':
      await admin.from('video_renders').update({
        status: 'ready', bucket: 'renders', path: body.path,
        poster_path: body.posterPath, finished_at: now,
      }).eq('id', body.renderId)
      break

    case 'render.failed':
      await admin.from('video_renders')
        .update({ status: 'failed', error: body.error, finished_at: now })
        .eq('id', body.renderId)
      break

    case 'post.published':
      await admin.from('social_posts')
        .update({ status: 'published', external_id: body.externalId, published_at: now })
        .eq('id', body.postId)
      break

    case 'post.failed':
      await admin.from('social_posts')
        .update({ status: 'failed', error: body.error })
        .eq('id', body.postId)
      break

    default:
      return fail(`Unknown event "${body.event}"`, 400)
  }

  await admin.from('events').insert({
    entity: 'workflow', action: body.event, payload: body,
  })

  return json({ ok: true })
})
