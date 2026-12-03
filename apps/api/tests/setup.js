import { afterAll, beforeEach } from 'vitest'
import { pool } from '../src/config/db.js'
import { resetLoginLimiter } from '../src/lib/loginLimiter.js'

let tables
beforeEach(async () => {
  resetLoginLimiter()
  tables ??= (await pool.query(`select string_agg(format('%I', tablename), ', ') as t from pg_tables where schemaname = 'public'`)).rows[0].t
  await pool.query(`truncate ${tables} restart identity cascade`)
})

afterAll(() => pool.end())
