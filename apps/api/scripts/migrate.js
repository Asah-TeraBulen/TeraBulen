// Menjalankan migrasi SQL berurutan dengan pencatatan di tabel schema_migrations.
// Opsi: --baseline <nomor> (mis. --baseline 012), --yes (izinkan host non-localhost).
import { runMigrations } from '../src/lib/migrator.js'

const args = process.argv.slice(2)
const yes = args.includes('--yes')
const baselineIdx = args.indexOf('--baseline')
const baseline = baselineIdx >= 0 ? args[baselineIdx + 1] : null
if (baselineIdx >= 0 && !baseline) {
  throw new Error('Pemakaian: npm run migrate -- --baseline <nomor>')
}

const result = await runMigrations({
  connectionString: process.env.DATABASE_URL,
  baseline,
  yes,
})

if (result.baselined.length) console.log(`Baseline dicatat (${result.baselined.length}): ${result.baselined.join(', ')}`)
if (result.applied.length) console.log(`Migrasi diterapkan (${result.applied.length}): ${result.applied.join(', ')}`)
if (!result.baselined.length && !result.applied.length) console.log('Semua migrasi sudah diterapkan. Tidak ada yang dijalankan.')
