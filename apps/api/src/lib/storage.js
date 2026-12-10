import { env } from '../config/env.js'
import { AppError } from './errors.js'

const storageBase = () => `${env.SUPABASE_URL.replace(/\/+$/, '')}/storage/v1`

// Supabase Storage lewat REST (tanpa SDK). Kunci service role hanya di server.
async function storage(path, init) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY belum diisi; unggah file tidak bisa dipakai.')
  }
  const key = env.SUPABASE_SERVICE_ROLE_KEY
  const res = await fetch(`${storageBase()}${path}`, {
    ...init,
    headers: { apikey: key, Authorization: `Bearer ${key}`, ...init.headers },
  })
  if (!res.ok) throw new Error(`Supabase Storage ${init.method} ${path} gagal: ${res.status} ${await res.text()}`)
  return res.json()
}

export async function uploadObject(bucket, objectPath, bytes, contentType) {
  await storage(`/object/${bucket}/${objectPath}`, { method: 'POST', headers: { 'Content-Type': contentType }, body: bytes })
}

export async function deleteObject(bucket, objectPath) {
  await storage(`/object/${bucket}/${objectPath}`, { method: 'DELETE' })
}

export function publicUrl(bucket, objectPath) {
  return `${storageBase()}/object/public/${bucket}/${objectPath}`
}

// URL sementara untuk file di bucket privat.
export async function signedUrl(bucket, objectPath, expiresIn = 3600) {
  const { signedURL } = await storage(`/object/sign/${bucket}/${objectPath}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ expiresIn }),
  })
  return `${storageBase()}${signedURL}`
}

const SIGNATURES = [
  { type: 'image/jpeg', ext: 'jpg', magic: [0xff, 0xd8, 0xff] },
  { type: 'image/png', ext: 'png', magic: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  // "RIFF" <ukuran 4 byte> "WEBP"; null = byte bebas.
  { type: 'image/webp', ext: 'webp', magic: [0x52, 0x49, 0x46, 0x46, null, null, null, null, 0x57, 0x45, 0x42, 0x50] },
]

// Jenis file dibaca dari isi file, bukan dari nama atau Content-Type kiriman klien.
export function imageType(buffer) {
  return SIGNATURES.find((s) => s.magic.every((b, i) => b === null || buffer[i] === b)) ?? null
}

// multipart/form-data dibaca dengan Response.formData() bawaan Node, tanpa library tambahan.
// maxBytes dicek sebelum body dibaca seluruhnya dan sekali lagi pada ukuran file.
export function imageUpload(field, maxBytes) {
  const tooLarge = () => new AppError(413, 'FILE_TOO_LARGE', `Ukuran foto maksimal ${maxBytes / 1024 / 1024} MB.`, field)
  return async (req, res, next) => {
    const contentType = req.headers['content-type'] ?? ''
    if (!contentType.toLowerCase().startsWith('multipart/form-data')) {
      throw new AppError(422, 'VALIDATION_ERROR', 'Pilih foto dulu.', field)
    }
    const chunks = []
    let size = 0
    // Ruang untuk header multipart di luar file.
    for await (const chunk of req) {
      size += chunk.length
      if (size > maxBytes + 64 * 1024) throw tooLarge()
      chunks.push(chunk)
    }
    let form
    try {
      form = await new Response(Buffer.concat(chunks), { headers: { 'Content-Type': contentType } }).formData()
    } catch {
      throw new AppError(422, 'VALIDATION_ERROR', 'Format unggahan tidak valid.', field)
    }
    const file = form.get(field)
    if (!(file instanceof Blob) || file.size === 0) throw new AppError(422, 'VALIDATION_ERROR', 'Pilih foto dulu.', field)
    if (file.size > maxBytes) throw tooLarge()
    const bytes = Buffer.from(await file.arrayBuffer())
    const type = imageType(bytes)
    if (!type) throw new AppError(415, 'UNSUPPORTED_FILE', 'Foto harus berformat JPG, PNG, atau WebP.', field)
    req.file = { bytes, type: type.type, ext: type.ext }
    next()
  }
}
