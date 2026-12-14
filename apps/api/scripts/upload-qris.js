// Mengunggah gambar QRIS toko ke bucket publik Supabase lalu mengisi store.qris_image_url.
// Pemakaian: npm run seed:qris -- <path-gambar-qris>
import { readFile } from 'node:fs/promises'
import { pool } from '../config/db.js'
import { imageType } from '../lib/storage.js'
import { saveStoreQris } from '../services/store.js'

const filePath = process.argv[2]
if (!filePath) throw new Error('Pemakaian: npm run seed:qris -- <path-gambar-qris>')

try {
  const bytes = await readFile(filePath)
  const type = imageType(bytes)
  if (!type) throw new Error('Gambar QRIS harus berformat JPG, PNG, atau WebP.')
  const merchant = process.env.QRIS_MERCHANT_NAME?.trim() || null
  const updated = await saveStoreQris(pool, { bytes, type: type.type, ext: type.ext }, merchant)
  console.log(`QRIS toko diperbarui: ${updated.qris_image_url}`)
} finally {
  await pool.end()
}
