import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import pg from 'pg'
import { afterEach, describe, expect, test } from 'vitest'
import { runMigrations } from '../src/lib/migrator.js'

const URL_DB = process.env.TEST_DATABASE_URL ?? 'postgres://postgres:test@localhost:5433/postgres'
const tempDirs = []

async function makeTempMigrations(files) {
  const dir = await mkdtemp(join(tmpdir(), 'tb-mig-'))
  tempDirs.push(dir)
  for (const [name, sql] of Object.entries(files)) {
    await writeFile(join(dir, name), sql, 'utf8')
  }
  return pathToFileURL(dir + '/')
}

afterEach(async () => {
  while (tempDirs.length) await rm(tempDirs.pop(), { recursive: true, force: true })
  // Pulihkan skema asli agar suite test berikutnya tidak terganggu.
  const client = new pg.Client({ connectionString: URL_DB })
  await client.connect()
  try {
    await client.query('drop table if exists _mig_test_a, _mig_test_b, schema_migrations cascade')
  } finally {
    await client.end()
  }
})

describe('migrator', () => {
  test('DB kosong → migrate → jalankan lagi tidak menjalankan apa pun', async () => {
    const dir = await makeTempMigrations({
      '001_a.sql': 'create table _mig_test_a (id int);',
      '002_b.sql': 'create table _mig_test_b (id int);',
    })
    const first = await runMigrations({ connectionString: URL_DB, migrationsDir: dir })
    expect(first.applied).toEqual(['001_a.sql', '002_b.sql'])

    const second = await runMigrations({ connectionString: URL_DB, migrationsDir: dir })
    expect(second.applied).toEqual([])
    expect(second.skipped).toEqual(['001_a.sql', '002_b.sql'])
  })

  test('baseline mencatat berkas lama TANPA mengeksekusi SQL-nya, hanya menjalankan yang lebih baru', async () => {
    const dir = await makeTempMigrations({
      '001_old.sql': 'select 1 / 0;', // kalau dieksekusi pasti meledak
      '012_old.sql': 'select 1 / 0;',
      '013_new.sql': 'create table _mig_test_a (id int);',
    })
    const res = await runMigrations({ connectionString: URL_DB, migrationsDir: dir, baseline: '012' })
    expect(res.baselined).toEqual(['001_old.sql', '012_old.sql'])
    expect(res.applied).toEqual(['013_new.sql'])
  })

  test('host non-localhost ditolak tanpa --yes', async () => {
    await expect(
      runMigrations({ connectionString: 'postgres://u:p@db.contoh.supabase.co:5432/postgres' }),
    ).rejects.toThrow(/non-lokal/)
  })

  test('berkas yang gagal dibatalkan dan tidak dicatat; berkas sebelumnya tetap tercatat', async () => {
    const dir = await makeTempMigrations({
      '001_ok.sql': 'create table _mig_test_a (id int);',
      '002_bad.sql': 'create table _mig_test_b (id int); select 1 / 0;',
    })
    await expect(runMigrations({ connectionString: URL_DB, migrationsDir: dir })).rejects.toThrow(/002_bad\.sql/)
    const client = new pg.Client({ connectionString: URL_DB })
    await client.connect()
    try {
      expect((await client.query('select filename from schema_migrations')).rows).toEqual([{ filename: '001_ok.sql' }])
      expect((await client.query(`select to_regclass('_mig_test_b') as t`)).rows[0].t).toBeNull()
    } finally {
      await client.end()
    }
  })

  test('baseline selain 3 digit ditolak', async () => {
    const dir = await makeTempMigrations({})
    await expect(runMigrations({ connectionString: URL_DB, migrationsDir: dir, baseline: '12' })).rejects.toThrow(/baseline/)
  })
})
