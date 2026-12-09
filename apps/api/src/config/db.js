import pg from 'pg'
import { env } from './env.js'

// bigint (id, count) dibaca sebagai number; id di skema tidak akan melewati 2^53.
pg.types.setTypeParser(pg.types.builtins.INT8, Number)
pg.types.setTypeParser(pg.types.builtins.NUMERIC, Number)

// Pooler Supabase (session mode) memberi 15 koneksi per user, dibagi antara server Render dan laptop dev.
export const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 5 })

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
