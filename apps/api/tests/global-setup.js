import { readdir, readFile } from 'node:fs/promises'
import pg from 'pg'

const MIGRATIONS = new URL('../../../database/migrations/', import.meta.url)

// Sekali per `npm test`: skema dibuat ulang dari semua migrasi, berurutan.
export default async function () {
  const url = process.env.TEST_DATABASE_URL ?? 'postgres://postgres:test@localhost:5433/postgres'
  // Skema public dihapus total, jadi hanya boleh ke Postgres lokal, jangan pernah ke Supabase.
  if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname)) {
    throw new Error(`TEST_DATABASE_URL harus Postgres lokal, bukan ${new URL(url).hostname}`)
  }
  const client = new pg.Client({ connectionString: url })
  try {
    await client.connect()
  } catch (err) {
    throw new Error(`Postgres test tidak bisa dihubungi di ${url}. Jalankan: docker run -d --name tb-pg -e POSTGRES_PASSWORD=test -p 5433:5432 postgres:17`, { cause: err })
  }
  try {
    await client.query('drop schema if exists public cascade; create schema public')
    const files = (await readdir(MIGRATIONS)).filter((f) => f.endsWith('.sql')).sort()
    for (const f of files) await client.query(await readFile(new URL(f, MIGRATIONS), 'utf8'))
  } finally {
    await client.end()
  }
}
