/**
 * Prompt composition.
 *
 * The whole product depends on one idea: the shoe is described once, frozen,
 * and repeated verbatim in every frame of every batch. Only the axes around it
 * move. Keep the section order stable — models weight leading tokens more
 * heavily, so the product block goes first and stays first.
 */

export type AxisChoice = { axis: string; label: string; fragment: string; id: string }

export const PRODUCT_LOCK_RULES = [
  'Reproduce the product exactly as shown in the reference images.',
  'Do not alter its shape, proportions, panel seams, stitching, logo placement, logo size, colour blocking, material finish, midsole profile, outsole tread, laces or hardware.',
  'The product is the subject of record; the person and setting exist only to display it.',
  'Both shoes must be the same model and colourway, left and right correctly handed.',
].join(' ')

export const DEFAULT_NEGATIVE = [
  'altered logo', 'distorted branding', 'extra straps', 'wrong colourway',
  'melted or warped sole', 'six toes', 'malformed feet', 'mismatched pair',
  'text overlay', 'watermark', 'plastic skin', 'blurry product',
].join(', ')

export function buildPrompt(input: {
  descriptor: string
  choices: AxisChoice[]
  negative?: string
}): string {
  const byAxis = (axis: string) => input.choices.find((c) => c.axis === axis)?.fragment

  const sections: Array<[string, string | undefined]> = [
    ['PRODUCT (must not change)', input.descriptor],
    ['PRODUCT RULES', PRODUCT_LOCK_RULES],
    ['MODEL', byAxis('model')],
    ['POSE', byAxis('pose')],
    ['WARDROBE', byAxis('wardrobe')],
    ['SCENE', byAxis('scene')],
    ['LIGHTING', byAxis('lighting')],
    ['CAMERA', byAxis('camera')],
    ['OUTPUT', 'Photorealistic editorial product photograph. Natural skin texture and fabric detail. The product must be sharp, unobstructed and clearly legible in frame.'],
    ['AVOID', input.negative || DEFAULT_NEGATIVE],
  ]

  return sections
    .filter(([, v]) => Boolean(v))
    .map(([k, v]) => `${k}: ${v}`)
    .join('\n\n')
}

/** Deterministic PRNG so a seed always reproduces the same axis picks. */
export function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Weighted pick without replacement across a single axis. */
export function pickWeighted<T extends { weight: number }>(items: T[], rand: () => number): T {
  const total = items.reduce((s, i) => s + i.weight, 0)
  let r = rand() * total
  for (const item of items) {
    r -= item.weight
    if (r <= 0) return item
  }
  return items[items.length - 1]
}
