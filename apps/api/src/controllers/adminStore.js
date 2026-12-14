import { query } from '../config/db.js'
import { AppError } from '../lib/errors.js'
import { formatStore, saveStoreQris } from '../services/store.js'

export async function uploadQris(req, res) {
  const row = await saveStoreQris({ query }, req.file)
  res.json(formatStore(row))
}

export async function updateStore(req, res) {
  const data = req.body
  const fields = []
  const values = []
  const setField = (col, val, cast = '') => {
    values.push(val)
    fields.push(`${col} = $${values.length}${cast}`)
  }

  for (const key of ['whatsapp', 'qris_merchant_name', 'tagline', 'address']) {
    if (data[key] !== undefined) setField(key, data[key])
  }
  if (data.opening_hours !== undefined) {
    const sorted = [...data.opening_hours].sort((a, b) => a.day - b.day)
    setField('opening_hours', JSON.stringify(sorted), '::jsonb')
  }

  if (fields.length > 0) {
    const { rows } = await query(`update store set ${fields.join(', ')} where id = 1 returning *`, values)
    if (!rows[0]) throw new AppError(404, 'NOT_FOUND', 'Data toko belum diisi.')
    return res.json(formatStore(rows[0]))
  }

  const { rows } = await query('select * from store where id = 1')
  if (!rows[0]) throw new AppError(404, 'NOT_FOUND', 'Data toko belum diisi.')
  res.json(formatStore(rows[0]))
}
