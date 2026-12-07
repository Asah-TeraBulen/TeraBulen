import pg from 'pg'
import { env } from './env.js'

// bigint (id, count) dibaca sebagai number; id di skema tidak akan melewati 2^53.
pg.types.setTypeParser(pg.types.builtins.INT8, Number)
pg.types.setTypeParser(pg.types.builtins.NUMERIC, Number)

// Di Vercel tiap salinan fungsi membuka pool sendiri; koneksi kecil supaya pooler Supabase tidak penuh.
export const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: process.env.VERCEL ? 3 : 10 })

export const query = (sql, params) => pool.query(sql, params)

export async function tx(fn) {
  const client = await pool.connect()
  try {
    await client.query('begin')
    const result = await fn(client)
    await client.query('commit')
    return result
  } catch (err) {
    await client.query('rollback')
    throw err
  } finally {
    client.release()
  }
}
