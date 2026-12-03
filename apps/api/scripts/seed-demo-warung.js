// Akun warung contoh untuk demo/presentasi MVP. Semua nama, warung, alamat, dan nomor HP fiktif.
// Aman dijalankan ulang: akun dengan nomor yang sama diperbarui, pengajuannya dibuat ulang.
import { tx, pool } from '../src/config/db.js'
import { hashPassword } from '../src/services/users.js'

const password = process.env.DEMO_PASSWORD ?? ''
if (password.length < 8) throw new Error('DEMO_PASSWORD minimal 8 karakter (dipakai semua akun contoh).')

// days = berapa hari lalu pengajuan dikirim; nomor 62899… dipakai khusus akun contoh.
const ACCOUNTS = [
  { name: 'Siti Aminah', phone: '628990000001', shop: 'Warung Bu Siti', address: 'Jl. Manisi No. 21, Cipadung', note: 'Belanja sembako tiap minggu', status: 'approved', days: 12 },
  { name: 'Dedi Kurniawan', phone: '628990000002', shop: 'Toko Berkah Dedi', address: 'Jl. Cipadung Permai No. 8', note: 'Warung kelontong dekat sekolah', status: 'approved', days: 9 },
  { name: 'Euis Rohaeti', phone: '628990000003', shop: 'Warung Teh Euis', address: 'Gg. Sukaresmi No. 4, Cipadung', note: null, status: 'approved', days: 6 },
  { name: 'Asep Saepudin', phone: '628990000004', shop: 'Warung Kang Asep', address: 'Jl. Manisi Gg. Mawar No. 3', note: 'Baru buka bulan ini, butuh stok mi dan minyak', status: 'pending', days: 1 },
  { name: 'Rina Marlina', phone: '628990000005', shop: 'Kios Rina', address: 'Jl. Cipadung Kidul No. 15', note: 'Belanja dua kali seminggu', status: 'pending', days: 0 },
  { name: 'Yudi Hermawan', phone: '628990000006', shop: 'Warung Yudi', address: null, note: null, status: 'rejected', days: 4, message: 'Alamat warung belum diisi. Silakan ajukan lagi dengan alamat lengkap.' },
]

try {
  const hash = await hashPassword(password)
  await tx(async (db) => {
    for (const a of ACCOUNTS) {
      const { rows } = await db.query(
        `insert into users (name, shop_name, phone, password_hash, price_tier, created_at)
         values ($1, $2, $3, $4, $5, now() - make_interval(days => $6 + 2))
         on conflict (phone) do update set name = excluded.name, shop_name = excluded.shop_name,
           password_hash = excluded.password_hash, price_tier = excluded.price_tier
         returning id`,
        [a.name, a.shop, a.phone, hash, a.status === 'approved' ? 'wholesale' : 'retail', a.days],
      )
      const userId = rows[0].id
      await db.query('delete from wholesale_applications where user_id = $1', [userId])
      const app = await db.query(
        `insert into wholesale_applications (user_id, shop_name, shop_address, note, status, rejection_message, submitted_at, decided_at)
         values ($1, $2, $3, $4, $5, $6, now() - make_interval(days => $7, hours => 3),
                 case when $5 = 'pending' then null else now() - make_interval(days => $7) end)
         returning id`,
        [userId, a.shop, a.address, a.note, a.status, a.message ?? null, a.days],
      )
      // Pengajuan pending muncul di lonceng pemilik; yang sudah diputuskan dianggap sudah dibaca.
      await db.query(
        `insert into notifications (type, application_id, read_at, created_at)
         values ('wholesale_application', $1, case when $2 = 'pending' then null else now() end, now() - make_interval(days => $3, hours => 3))`,
        [app.rows[0].id, a.status, a.days],
      )
      console.log(`${a.status.padEnd(8)} ${a.phone}  ${a.shop}`)
    }
  })
  console.log(`${ACCOUNTS.length} akun warung contoh siap. Kata sandi semua akun = DEMO_PASSWORD.`)
} finally {
  await pool.end()
}
