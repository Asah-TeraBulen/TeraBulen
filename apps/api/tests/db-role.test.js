import { expect, test } from 'vitest'
import { pool, query } from '../src/config/db.js'
import { makeUser } from './helpers.js'

// Jalankan fn sebagai role API di dalam transaksi yang selalu di-rollback.
async function asApiRole(fn) {
  const client = await pool.connect()
  try {
    await client.query('begin')
    await client.query('set local role terabulen_api')
    return await fn(client)
  } finally {
    await client.query('rollback')
    client.release()
  }
}

test('terabulen_api bisa baca dan tulis tabel walau RLS aktif, tanpa BYPASSRLS', async () => {
  const user = await makeUser()
  await asApiRole(async (db) => {
    expect((await db.query('select id from users where id = $1', [user.id])).rows).toHaveLength(1)
    expect((await db.query(`update users set name = 'Ganti' where id = $1`, [user.id])).rowCount).toBe(1)
    await db.query(`insert into categories (code, name) values ('ZZ', 'Uji') returning id`)
    await db.query(`insert into login_attempts (key, count, reset_at) values ('k', 1, now())`)
    await db.query('delete from login_attempts')
  })
})

test('terabulen_api bukan superuser, tanpa BYPASSRLS, dan tidak bisa mengubah skema', async () => {
  const { rows } = await query(`select rolsuper, rolbypassrls, rolcanlogin from pg_roles where rolname = 'terabulen_api'`)
  expect(rows[0]).toEqual({ rolsuper: false, rolbypassrls: false, rolcanlogin: false })
  await expect(asApiRole((db) => db.query('create table jahat (id int)'))).rejects.toMatchObject({ code: '42501' })
  await expect(asApiRole((db) => db.query('drop table users'))).rejects.toMatchObject({ code: '42501' })
})

test('setiap tabel public memakai RLS dan punya policy untuk terabulen_api', async () => {
  const { rows } = await query(
    `select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r'
       and (not c.relrowsecurity or not exists (
         select from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname and 'terabulen_api' = any (p.roles)))`,
  )
  expect(rows).toEqual([])
})
