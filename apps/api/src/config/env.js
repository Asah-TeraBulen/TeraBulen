import { z } from "zod";

// Dibaca sekali saat start. Variabel yang belum dipakai kode tetap tercatat di .env.example.
const schema = z
  .object({
    DATABASE_URL: z.string().min(1),
    JWT_SECRET: z.string().min(16),
    PORT: z.coerce.number().int().default(3000),
    WEB_ORIGIN: z
      .string()
      .url()
      .transform((v) => v.replace(/\/+$/, ""))
      .default("http://localhost:5173"),
    // Jumlah proxy di depan API. Render = 3 (Cloudflare + 2 proxy internal), diukur 2026-12-09.
    TRUST_PROXY_HOPS: z.coerce.number().int().min(1).default(1),
    // Rahasia bersama dengan Vercel (header x-proxy-secret), lihat clientIp() di lib/rateLimit.js.
    PROXY_SECRET: z.string().min(32).optional(),
    // Opsional saat start supaya tes dan dev tanpa Storage tetap jalan; dicek saat file diunggah.
    SUPABASE_URL: z
      .string()
      .url()
      .transform((v) => v.replace(/\/+$/, ""))
      .optional(),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
    // Nilai kosong di .env dianggap tidak diisi, jadi default nama bucket di Supabase yang dipakai.
    STORAGE_BUCKET_PROOFS: z
      .string()
      .transform((v) => v || "proofs")
      .default("proofs"),
    STORAGE_BUCKET_PRODUCTS: z
      .string()
      .transform((v) => v || "products")
      .default("products"),
    // Layanan AI dari repo terpisah; opsional saat start.
    AI_SERVICE_URL: z
      .string()
      .url()
      .transform((v) => v.replace(/\/+$/, ""))
      .optional(),
    AI_INTERNAL_KEY: z.string().min(1).optional(),
    AI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120_000).default(30_000),
    // Email notifikasi; opsional. Tanpa SMTP_HOST, email dilewati dan hanya dicatat di log.
    SMTP_HOST: z.string().min(1).optional(),
    SMTP_PORT: z.coerce.number().int().default(465),
    SMTP_USER: z.string().min(1).optional(),
    SMTP_PASS: z.string().min(1).optional(),
    MAIL_FROM: z.string().min(1).optional(),
    OWNER_NOTIFY_EMAIL: z.email().optional(),
  })
  .refine((e) => !e.AI_SERVICE_URL || e.AI_INTERNAL_KEY, {
    path: ["AI_INTERNAL_KEY"],
    message: "Wajib diisi bila AI_SERVICE_URL diisi",
  });

// Variabel kosong (KEY=) dianggap tidak diisi.
const parsed = schema.safeParse(
  Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== "")),
);
if (!parsed.success) {
  const names = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
  throw new Error(
    `Env tidak valid atau belum diisi: ${names}. Lihat .env.example.`,
  );
}

export const env = parsed.data;