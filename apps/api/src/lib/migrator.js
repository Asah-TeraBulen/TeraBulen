import { readdir, readFile } from 'node:fs/promises'
import pg from 'pg'

const LOCAL_HOSTS = ['localhost', '127.0.0.1']

export async function runMigrations({
  connectionString,
  migrationsDir = new URL('../../../../database/migrations/', import.meta.url),
  baseline = null,
  yes = false,
}) {
  if (!connectionString) throw new Error('DATABASE_URL belum diisi.')
  if (baseline && !/^\d{3}$/.test(baseline)) throw new Error('Format baseline harus 3 digit, mis. 012.')
  const host = new URL(connectionString).hostname
  if (!LOCAL_HOSTS.includes(host) && !yes) throw new Error(`Host ${host} non-lokal. Tambahkan --yes bila memang sengaja.`)

  const files = (await readdir(migrationsDir)).filter((f) => f.endsWith('.sql')).sort()
  const client = new pg.Client({ connectionString })
  await client.connect()
  try {
    await client.query('create table if not exists schema_migrations (filename text primary key, applied_at timestamptz not null default now())')
    // RLS tanpa policy: role aplikasi tidak perlu dan tidak boleh mengubah riwayat migrasi (012 tidak idempotent).
    await client.query('alter table schema_migrations enable row level security')
    const done = new Set((await client.query('select filename from schema_migrations')).rows.map((r) => r.filename))

    const result = { applied: [], skipped: [], baselined: [] }
    for (const file of files) {
      if (done.has(file)) {
        result.skipped.push(file)
      } else if (baseline && file.slice(0, 3) <= baseline) {
        await client.query('insert into schema_migrations (filename) values ($1)', [file])
        result.baselined.push(file)
      } else {
        const sql = await readFile(new URL(file, migrationsDir), 'utf8')
        try {
          await client.query('begin')
          await client.query(sql)
          await client.query('insert into schema_migrations (filename) values ($1)', [file])
          await client.query('commit')
        } catch (err) {
          await client.query('rollback').catch(() => {})
          throw new Error(`Migrasi ${file} gagal: ${err.message}`, { cause: err })
        }
        result.applied.push(file)
      }
    }
    return result
  } finally {
    await client.end()
  }
}
