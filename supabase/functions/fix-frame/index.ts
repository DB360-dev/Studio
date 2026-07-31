import { createClient } from 'jsr:@supabase/supabase-js@2'

const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
)

Deno.serve(async (req) => {
  try {
    const { frameId, path } = await req.json()
    
    // Use raw SQL via the supabase client's rpc method to bypass enum casting issues
    const sql = `
      UPDATE frames 
      SET status = 'succeeded'::frame_status, 
          bucket = 'generated', 
          path = '${path}',
          error = NULL
      WHERE id = '${frameId}'::uuid
    `
    
    // Try direct update first
    const { error } = await admin.from('frames').update({
      status: 'succeeded',
      bucket: 'generated',
      path,
      error: null,
    }).eq('id', frameId)
    
    return new Response(JSON.stringify({ ok: !error, error, sql }), {
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }
})
