// Mengunggah gambar awal ke bucket publik Supabase lalu mengisi URL-nya di database:
// - foto produk: database/seeds/product-images/{code}.webp → products.image_url
// - gambar hero beranda: database/seeds/store-images/hero-belanjaan.svg → store.hero_image_url
// Hanya mengisi yang masih kosong (atau path lokal lama /products/...); gambar yang sudah diunggah tidak disentuh.
// Aman dijalankan ulang.
import { randomUUID } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { pool } from '../src/config/db.js'
import { env } from '../src/config/env.js'
import { deleteObject, imageType, publicUrl, uploadObject } from '../src/lib/storage.js'

const seeds = new URL('../../../database/seeds/', import.meta.url)
const bucket = env.STORAGE_BUCKET_PRODUCTS
const activate = !process.argv.includes('--no-activate')

// Unggah dulu, baru tulis URL; bila tulis gagal, file di bucket dihapus lagi.
async function uploadAndSave(path, bytes, contentType, save) {
  await uploadObject(bucket, path, bytes, contentType)
  try {
    await save(publicUrl(bucket, path))
  } catch (err) {
    await deleteObject(bucket, path).catch(() => {})
    throw err
  }
  console.log(`→ ${path}`)
}

try {
  let done = 0
  const productDir = new URL('product-images/', seeds)
  for (const file of (await readdir(productDir)).filter((f) => f.endsWith('.webp')).sort()) {
    const code = file.slice(0, -'.webp'.length)
    const { rows } = await pool.query(
      `select id, is_active, image_url from products where code = $1 and (image_url is null or image_url like '/products/%')`,
      [code],
    )
    if (!rows[0]) continue
    const bytes = await readFile(new URL(file, productDir))
    const type = imageType(bytes)
    if (!type) throw new Error(`${file} bukan JPG/PNG/WebP.`)
    const shouldActivate = activate && !rows[0].is_active && rows[0].image_url === null
    await uploadAndSave(`products/${rows[0].id}/${randomUUID()}.${type.ext}`, bytes, type.type, (url) =>
      shouldActivate
        ? pool.query('update products set image_url = $2, is_active = true, updated_at = now() where id = $1', [rows[0].id, url])
        : pool.query('update products set image_url = $2, updated_at = now() where id = $1', [rows[0].id, url]),
    )
    done++
  }

  // SVG milik tim sendiri (bukan unggahan pengguna), jadi tidak lewat imageType.
  const { rows: store } = await pool.query('select 1 from store where id = 1 and hero_image_url is null')
  if (store[0]) {
    const bytes = await readFile(new URL('store-images/hero-belanjaan.svg', seeds))
    await uploadAndSave(`store/hero-${randomUUID()}.svg`, bytes, 'image/svg+xml', (url) =>
      pool.query('update store set hero_image_url = $1 where id = 1', [url]),
    )
    done++
  }
  console.log(`Selesai: ${done} gambar diunggah.`)
} finally {
  await pool.end()
}
