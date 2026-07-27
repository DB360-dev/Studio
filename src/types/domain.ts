export type UserRole = 'admin' | 'editor' | 'retoucher' | 'qa' | 'publisher'
export type ProductStage =
  | 'intake' | 'retouching' | 'ready' | 'generating'
  | 'review' | 'approved' | 'published' | 'archived'
export type AssetKind = 'raw' | 'retouched' | 'reference'
export type BatchStatus = 'draft' | 'queued' | 'running' | 'partial' | 'succeeded' | 'failed' | 'cancelled'
export type FrameStatus = 'queued' | 'running' | 'succeeded' | 'failed' | 'skipped'
export type ReviewDecision = 'approved' | 'rejected' | 'changes_requested'
export type RenderStatus = 'queued' | 'rendering' | 'ready' | 'failed'
export type PostStatus = 'draft' | 'scheduled' | 'publishing' | 'published' | 'failed'
export type Platform = 'instagram' | 'tiktok' | 'facebook' | 'youtube_shorts' | 'pinterest'
export type PresetAxis = 'pose' | 'scene' | 'wardrobe' | 'lighting' | 'camera' | 'model'

export interface Profile {
  id: string
  full_name: string
  role: UserRole
  avatar_url: string | null
  created_at: string
}

export interface Invite {
  id: string
  email: string
  role: UserRole
  token: string
  note: string | null
  invited_by: string | null
  expires_at: string
  accepted_at: string | null
  accepted_by: string | null
  created_at: string
}

export interface InvitePreview {
  email: string
  role: UserRole
  expires_at: string
}

export interface Product {
  id: string
  sku: string
  name: string
  brand: string | null
  category: string
  colorway: string | null
  stage: ProductStage
  descriptor: string | null
  descriptor_locked: boolean
  locked_at: string | null
  locked_by: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface Asset {
  id: string
  product_id: string
  kind: AssetKind
  bucket: string
  path: string
  width: number | null
  height: number | null
  bytes: number | null
  checksum: string | null
  is_reference: boolean
  angle: string | null
  notes: string | null
  uploaded_by: string | null
  created_at: string
}

export interface Preset {
  id: string
  axis: PresetAxis
  label: string
  fragment: string
  weight: number
  active: boolean
  created_at: string
}

export interface Batch {
  id: string
  product_id: string
  name: string
  model: string
  frame_count: number
  base_seed: number
  status: BatchStatus
  descriptor_snapshot: string
  reference_asset_ids: string[]
  negative_prompt: string
  axes: PresetAxis[]
  created_by: string | null
  dispatched_at: string | null
  finished_at: string | null
  error: string | null
  created_at: string
}

export interface Frame {
  id: string
  batch_id: string
  product_id: string
  frame_no: number
  seed: number
  status: FrameStatus
  prompt: string
  axis_choices: Record<string, { id: string; label: string }>
  bucket: string | null
  path: string | null
  provider_meta: unknown
  latency_ms: number | null
  cost_usd: number | null
  error: string | null
  decision: ReviewDecision | null
  fidelity: number | null
  created_at: string
}

export interface Review {
  id: string
  subject: 'frame' | 'video_render' | 'social_post'
  subject_id: string
  reviewer_id: string
  decision: ReviewDecision
  fidelity: number | null
  notes: string | null
  created_at: string
}

export interface VideoRender {
  id: string
  product_id: string
  name: string
  frame_ids: string[]
  template: string
  aspect_ratio: string
  duration_s: number
  status: RenderStatus
  bucket: string | null
  path: string | null
  poster_path: string | null
  decision: ReviewDecision | null
  created_by: string | null
  created_at: string
  finished_at: string | null
  error: string | null
}

export interface SocialPost {
  id: string
  product_id: string
  video_render_id: string | null
  frame_id: string | null
  platform: Platform
  caption: string
  hashtags: string[]
  scheduled_for: string | null
  status: PostStatus
  external_id: string | null
  published_at: string | null
  error: string | null
  created_by: string | null
  created_at: string
}

/** Frame joined with its batch + product, as the review queue needs it. */
export interface FrameWithContext extends Frame {
  batches: Pick<Batch, 'id' | 'name' | 'model' | 'descriptor_snapshot' | 'reference_asset_ids'>
  products: Pick<Product, 'id' | 'sku' | 'name' | 'colorway'>
}
