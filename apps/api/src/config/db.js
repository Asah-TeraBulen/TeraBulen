import pg from 'pg'
import { env } from './env.js'

// bigint (id, count) dibaca sebagai number; id di skema tidak akan melewati 2^53.
pg.types.setTypeParser(pg.types.builtins.INT8, Number)
pg.types.setTypeParser(pg.types.builtins.NUMERIC, Number)

// Pooler Supabase (session mode) memberi 15 koneksi per user, dibagi antara server Render dan laptop dev.
export const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 5 })

// Tanpa penangan ini, koneksi idle yang diputus pooler Supabase memancarkan 'error' tanpa pendengar dan mematikan proses.
pool.on('error', (err) => console.error('Koneksi database idle terputus:', err.message))

export const query = (sql, params) => pool.query(sql, params)

// Pola ILIKE "mengandung q": \, % dan _ dari pengguna di-escape supaya dicari sebagai huruf biasa, bukan wildcard.
export const likePattern = (q) => (q ? `%${q.replace(/[\\%_]/g, '\\$&')}%` : null)

export async function tx(fn) {
  const client = await pool.connect()
  // Koneksi yang mati saat dipinjam juga memancarkan 'error', kadang setelah transaksi selesai. Pendengar dibiarkan pada
  // koneksi rusak (dibuang pool) dan dilepas dari koneksi sehat supaya tidak menumpuk.
  const onError = (err) => console.error('Koneksi database terputus saat transaksi:', err.message)
  client.on('error', onError)
  let broken
  try {
    await client.query('begin')
    const result = await fn(client)
    await client.query('commit')
    return result
  } catch (err) {
    // Rollback gagal = koneksinya mati: error asli tetap yang dilempar, dan koneksinya dibuang dari pool.
    await client.query('rollback').catch((rollbackErr) => {
      broken = rollbackErr
    })
    throw err
  } finally {
    if (!broken) client.off('error', onError)
    client.release(broken)
  }
}
