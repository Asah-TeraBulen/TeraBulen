import { z } from 'zod'

// Dibaca sekali saat start. Variabel yang belum dipakai kode tetap tercatat di .env.example.
const schema = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(16),
  PORT: z.coerce.number().int().default(3000),
  WEB_ORIGIN: z.string().url().default('http://localhost:5173'),
  // Opsional saat start supaya tes dan dev tanpa Storage tetap jalan; dicek saat file diunggah.
  SUPABASE_URL: z
    .string()
    .url()
    .transform((v) => v.replace(/\/+$/, ''))
    .optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  // Nilai kosong di .env dianggap tidak diisi, jadi default nama bucket di Supabase yang dipakai.
  STORAGE_BUCKET_PROOFS: z.string().transform((v) => v || 'proofs').default('proofs'),
  STORAGE_BUCKET_PRODUCTS: z.string().transform((v) => v || 'products').default('products'),
  // Layanan AI dari repo terpisah; opsional saat start.
  AI_SERVICE_URL: z
    .string()
    .url()
    .transform((v) => v.replace(/\/+$/, ''))
    .optional(),
  AI_INTERNAL_KEY: z.string().min(1).optional(),
})

// Variabel kosong (KEY=) dianggap tidak diisi.
const parsed = schema.safeParse(Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== '')))
if (!parsed.success) {
  const names = parsed.error.issues.map((i) => i.path.join('.')).join(', ')
  throw new Error(`Env tidak valid atau belum diisi: ${names}. Lihat .env.example.`)
}

export const env = parsed.data
