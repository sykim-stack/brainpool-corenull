// R2 (S3-compatible) helpers — no SDK, SigV4 via WebCrypto.
const enc = new TextEncoder()
const hex = (buf) => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('')
async function sha256(data) { return hex(await crypto.subtle.digest('SHA-256', typeof data === 'string' ? enc.encode(data) : data)) }
async function hmac(key, data) {
  const k = await crypto.subtle.importKey('raw', typeof key === 'string' ? enc.encode(key) : key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return crypto.subtle.sign('HMAC', k, enc.encode(data))
}
export function r2Config() {
  const accountId = process.env.R2_ACCOUNT_ID || '2ac922fcde04603c4bf2b035f85862d8'
  const accessKeyId = process.env.R2_ACCESS_KEY_ID
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY
  const bucket = process.env.R2_BUCKET || 'corenull-media'
  const publicBase = (process.env.R2_PUBLIC_BASE || 'https://pub-cbf30f230cdf43d6ad555c9261e89b25.r2.dev').replace(/\/$/, '')
  if (!accessKeyId || !secretAccessKey) return null
  return { accountId, accessKeyId, secretAccessKey, bucket, publicBase, endpoint: `https://${accountId}.r2.cloudflarestorage.com` }
}
async function signingKey(secret, date) {
  let k = await hmac('AWS4' + secret, date)
  k = await hmac(k, 'auto'); k = await hmac(k, 's3'); k = await hmac(k, 'aws4_request')
  return k
}
export async function r2PresignedPut(cfg, key, contentType, expires = 3600) {
  const now = new Date()
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '')
  const date = amzDate.slice(0, 8)
  const scope = `${date}/auto/s3/aws4_request`
  const host = `${cfg.accountId}.r2.cloudflarestorage.com`
  const params = new URLSearchParams({
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${cfg.accessKeyId}/${scope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(expires),
    'X-Amz-SignedHeaders': 'host',
  })
  const canonical = ['PUT', `/${cfg.bucket}/${key}`, params.toString(), `host:${host}\n`, 'host', 'UNSIGNED-PAYLOAD'].join('\n')
  const toSign = ['AWS4-HMAC-SHA256', amzDate, scope, await sha256(canonical)].join('\n')
  const sig = hex(await hmac(await signingKey(cfg.secretAccessKey, date), toSign))
  return `${cfg.endpoint}/${cfg.bucket}/${key}?${params}&X-Amz-Signature=${sig}`
}
export async function r2Put(cfg, key, buffer, contentType) {
  const url = await r2PresignedPut(cfg, key, contentType)
  const res = await fetch(url, { method: 'PUT', headers: { 'Content-Type': contentType }, body: buffer })
  if (!res.ok) throw new Error(`r2_put_failed_${res.status}`)
  return `${cfg.publicBase}/${key}`
}
