import { randomUUID } from 'node:crypto'
import { DELIVERY_RADIUS_KM, FREE_SHIPPING_MIN, PAYMENT_WINDOW_MINUTES, SHIPPING_FEE, STORE_TIMEZONE } from '../config/rules.js'
import { env } from '../config/env.js'
import { AppError } from '../lib/errors.js'
import { deleteObject, publicUrl, uploadObject } from '../lib/storage.js'

// Jam buka dibaca di zona toko, bukan zona server.
export function isOpenNow(openingHours, now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: STORE_TIMEZONE, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  )
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday)
  const time = `${parts.hour}:${parts.minute}`
  const today = openingHours.find((h) => h.day === day)
  return Boolean(today && !today.closed && today.open <= time && time < today.close)
}

export function formatStore(s) {
  const store = {
    name: s.name,
    address: s.address,
    lat: s.lat,
    lng: s.lng,
    whatsapp: s.whatsapp,
    opening_hours: s.opening_hours,
    is_open_now: isOpenNow(s.opening_hours, new Date()),
    qris_image_url: s.qris_image_url,
    qris_merchant_name: s.qris_merchant_name,
    hero_image_url: s.hero_image_url,
    delivery_radius_km: DELIVERY_RADIUS_KM,
    free_shipping_min: FREE_SHIPPING_MIN,
    shipping_fee: SHIPPING_FEE,
    payment_window_minutes: PAYMENT_WINDOW_MINUTES,
  }
  if (s.tagline) store.tagline = s.tagline
  return store
}

export async function saveStoreQris(db, file, merchantName = null) {
  const { rows: existing } = await db.query('select qris_image_url from store where id = 1')
  if (!existing[0]) throw new AppError(404, 'NOT_FOUND', 'Data toko belum diisi.')

  const bucket = env.STORAGE_BUCKET_PRODUCTS
  const path = `store/qris-${randomUUID()}.${file.ext}`
  await uploadObject(bucket, path, file.bytes, file.type)
  const url = publicUrl(bucket, path)
  let updated
  try {
    ;({ rows: updated } = await db.query(
      'update store set qris_image_url = $1, qris_merchant_name = coalesce($2, qris_merchant_name) where id = 1 returning *',
      [url, merchantName],
    ))
  } catch (err) {
    await deleteObject(bucket, path).catch(() => {})
    throw err
  }
  const bucketPrefix = publicUrl(bucket, '')
  const oldUrl = existing[0].qris_image_url
  if (oldUrl?.startsWith(bucketPrefix)) {
    await deleteObject(bucket, oldUrl.slice(bucketPrefix.length)).catch(() => {})
  }
  return updated[0]
}
