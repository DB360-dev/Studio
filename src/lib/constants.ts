import type { ProductStage, BatchStatus, FrameStatus, PostStatus, RenderStatus, UserRole } from '@/types/domain'

/**
 * Pipeline stages in order. The order is load-bearing: the stage rail in the
 * product header and the dashboard funnel both read from this array.
 */
export const STAGES: { key: ProductStage; label: string; hint: string }[] = [
  { key: 'intake',     label: 'Intake',     hint: 'Raw shots uploaded' },
  { key: 'retouching', label: 'Retouch',    hint: 'Background and product cleanup' },
  { key: 'ready',      label: 'Locked',     hint: 'Descriptor frozen, references chosen' },
  { key: 'generating', label: 'Generate',   hint: 'Model shots rendering' },
  { key: 'review',     label: 'Review',     hint: 'QA checking product fidelity' },
  { key: 'approved',   label: 'Approved',   hint: 'Cleared for video and posting' },
  { key: 'published',  label: 'Published',  hint: 'Live on social' },
]

type Tone = 'neutral' | 'amber' | 'blue' | 'green' | 'red'

export const STAGE_TONE: Record<ProductStage, Tone> = {
  intake: 'neutral', retouching: 'amber', ready: 'blue', generating: 'amber',
  review: 'blue', approved: 'green', published: 'green', archived: 'neutral',
}

export const BATCH_TONE: Record<BatchStatus, Tone> = {
  draft: 'neutral', queued: 'neutral', running: 'amber', partial: 'amber',
  succeeded: 'green', failed: 'red', cancelled: 'neutral',
}

export const FRAME_TONE: Record<FrameStatus, Tone> = {
  queued: 'neutral', running: 'amber', succeeded: 'green', failed: 'red', skipped: 'neutral',
}

export const RENDER_TONE: Record<RenderStatus, Tone> = {
  queued: 'neutral', rendering: 'amber', ready: 'green', failed: 'red',
}

export const POST_TONE: Record<PostStatus, Tone> = {
  draft: 'neutral', scheduled: 'blue', publishing: 'amber', published: 'green', failed: 'red',
}

export const ROLE_LABEL: Record<UserRole, string> = {
  admin: 'Admin', editor: 'Editor', retoucher: 'Retoucher',
  qa: 'QA reviewer', publisher: 'Publisher',
}

export const AXIS_LABEL = {
  pose: 'Pose', scene: 'Scene', wardrobe: 'Wardrobe',
  lighting: 'Lighting', camera: 'Camera', model: 'Model',
} as const

export const PLATFORM_LABEL = {
  instagram: 'Instagram', tiktok: 'TikTok', facebook: 'Facebook',
  youtube_shorts: 'YouTube Shorts', pinterest: 'Pinterest',
} as const

/** Signed URL lifetime for previews. Long enough to browse, short enough to matter. */
export const SIGNED_URL_TTL = 60 * 60
