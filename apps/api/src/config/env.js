import { z } from 'zod'

// Dibaca sekali saat start. Variabel yang belum dipakai kode tetap tercatat di .env.example.
const schema = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(16),
  PORT: z.coerce.number().int().default(3000),
  WEB_ORIGIN: z.string().url().default('http://localhost:5173'),
})

const parsed = schema.safeParse(process.env)
if (!parsed.success) {
  const names = parsed.error.issues.map((i) => i.path.join('.')).join(', ')
  throw new Error(`Env tidak valid atau belum diisi: ${names}. Lihat .env.example.`)
}

export const env = parsed.data
