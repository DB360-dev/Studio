/**
 * Thin OpenRouter client. Server-side only — the key never reaches a browser.
 * Model IDs move fast; set OPENROUTER_MODEL in env rather than hardcoding.
 */

const ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions'

export type GeneratedImage = { dataUrl: string; mimeType: string }

export async function generateImage(opts: {
  prompt: string
  referenceUrls: string[]
  model?: string
  signal?: AbortSignal
}): Promise<{ image: GeneratedImage; raw: unknown; latencyMs: number }> {
  const key = Deno.env.get('OPENROUTER_API_KEY')
  if (!key) throw new Error('OPENROUTER_API_KEY is not set')

  const model = opts.model ?? Deno.env.get('OPENROUTER_MODEL') ?? 'google/gemini-2.5-flash-image-preview'
  const started = Date.now()

  const content: unknown[] = [{ type: 'text', text: opts.prompt }]
  for (const url of opts.referenceUrls) {
    content.push({ type: 'image_url', image_url: { url } })
  }

  const res = await fetch(ENDPOINT, {
    method: 'POST',
    signal: opts.signal,
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': Deno.env.get('OPENROUTER_REFERER') ?? '',
      'X-Title': Deno.env.get('OPENROUTER_TITLE') ?? 'Studio Pipeline',
    },
    body: JSON.stringify({
      model,
      modalities: ['image', 'text'],
      messages: [{ role: 'user', content }],
    }),
  })

  if (!res.ok) {
    const detail = await res.text()
    throw new Error(`OpenRouter ${res.status}: ${detail.slice(0, 500)}`)
  }

  const raw = await res.json()
  const image = raw?.choices?.[0]?.message?.images?.[0]?.image_url?.url

  if (typeof image !== 'string') {
    throw new Error('No image returned. Check the model supports image output.')
  }

  return {
    image: { dataUrl: image, mimeType: image.slice(5, image.indexOf(';')) || 'image/png' },
    raw: { id: raw.id, model: raw.model, usage: raw.usage },
    latencyMs: Date.now() - started,
  }
}

export function dataUrlToBytes(dataUrl: string): Uint8Array {
  const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}
