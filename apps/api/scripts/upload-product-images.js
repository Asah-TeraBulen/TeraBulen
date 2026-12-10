// Mengunggah foto awal produk (database/seeds/product-images/{code}.webp) ke bucket produk Supabase
// dan mengisi products.image_url. Hanya produk yang fotonya kosong atau masih path lokal lama (/products/...);
// foto yang sudah diunggah pemilik tidak disentuh. Aman dijalankan ulang.
import { randomUUID } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { pool } from '../src/config/db.js'
import { env } from '../src/config/env.js'
import { deleteObject, imageType, publicUrl, uploadObject } from '../src/lib/storage.js'

const dir = new URL('../../../database/seeds/product-images/', import.meta.url)
let done = 0

try {
  for (const file of (await readdir(dir)).filter((f) => f.endsWith('.webp')).sort()) {
    const code = file.slice(0, -'.webp'.length)
    const { rows } = await pool.query(
      `select id from products where code = $1 and (image_url is null or image_url like '/products/%')`,
      [code],
    )
    if (!rows[0]) continue
    const bytes = await readFile(new URL(file, dir))
    const type = imageType(bytes)
    if (!type) throw new Error(`${file} bukan JPG/PNG/WebP.`)
    const path = `products/${rows[0].id}/${randomUUID()}.${type.ext}`
    await uploadObject(env.STORAGE_BUCKET_PRODUCTS, path, bytes, type.type)
    try {
      await pool.query('update products set image_url = $2, updated_at = now() where id = $1', [rows[0].id, publicUrl(env.STORAGE_BUCKET_PRODUCTS, path)])
    } catch (err) {
      await deleteObject(env.STORAGE_BUCKET_PRODUCTS, path).catch(() => {})
      throw err
    }
    done++
    console.log(`${code} → ${path}`)
  }
  console.log(`Selesai: ${done} foto diunggah.`)
} finally {
  await pool.end()
}
