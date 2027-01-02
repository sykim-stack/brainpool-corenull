// CoreNull - Upload API
// 이미지 / 영상 통합 업로드
// Supabase Storage → URL 반환 → messages.meta.media 에 저장
// 용량 최적화는 클라이언트(lib/compressMedia)에서 먼저 수행한다.

const ALLOWED_IMAGE = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']
const ALLOWED_VIDEO = ['video/mp4', 'video/webm']
const MAX_VIDEO_SIZE = 25 * 1024 * 1024 // 25MB
const MAX_IMAGE_SIZE = 4 * 1024 * 1024  // 4MB — Vercel 4.5MB request body 한도 및 multipart 오버헤드 고려

const IMAGE_EXT = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

const handler = async (req) => {
  const traceId = crypto.randomUUID()

  if (req.method === 'POST') return handlePost(req, traceId)

  return Response.json({ _error: 'method_not_allowed', traceId }, { status: 500 })
}

const handlePost = async (req, traceId) => {
  let formData
  try {
    formData = await req.formData()
  } catch {
    return Response.json({ _error: 'invalid_multipart', traceId }, { status: 500 })
  }

  const files = formData.getAll('files')
  const post_id = formData.get('post_id')

  if (!files || files.length === 0) {
    return Response.json({ _error: 'files_required', traceId }, { status: 500 })
  }

  const { r2Config, r2Put } = await import('@/lib/r2')
  const r2 = r2Config()
  if (!r2) return Response.json({ _error: 'r2_not_configured', traceId }, { status: 500 })

  const results = []

  for (const file of files) {
    const mime = file.type
    const isImage = ALLOWED_IMAGE.includes(mime)
    const isVideo = ALLOWED_VIDEO.includes(mime)

    if (!isImage && !isVideo) {
      results.push({ _error: `unsupported_type: ${mime || 'unknown'}`, file: file.name })
      continue
    }

    if (isImage && file.size > MAX_IMAGE_SIZE) {
      results.push({ _error: 'image_too_large', file: file.name })
      continue
    }
    if (isVideo && file.size > MAX_VIDEO_SIZE) {
      results.push({ _error: 'video_too_large', file: file.name })
      continue
    }

    const bucket = isImage ? 'images' : 'videos'
    const ext = isImage
      ? (IMAGE_EXT[mime] || 'jpg')
      : (file.name.split('.').pop() || 'mp4')
    const path = post_id
      ? `${bucket}/${post_id}/${crypto.randomUUID()}.${ext}`
      : `${bucket}/orphan/${crypto.randomUUID()}.${ext}`

    const arrayBuffer = await file.arrayBuffer()
    const buffer = new Uint8Array(arrayBuffer)

    try {
      const url = await r2Put(r2, path, buffer, mime)
      results.push({ type: isImage ? 'image' : 'video', url, file: file.name })
    } catch (e) {
      results.push({ _error: e.message, file: file.name })
    }
  }

  return Response.json({ data: results, traceId })
}

export { handler as POST }
