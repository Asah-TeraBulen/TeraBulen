import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { ArrowLeft } from "lucide-react";
import { useToast } from "../components/ui.jsx";
import { useAuth } from "../lib/auth.jsx";

// Pesan validasi API bersifat umum; di form ini sebutkan isian yang salah.
const FIELD_ERRORS = {
  name: "Nama wajib diisi.",
  phone: "Nomor HP tidak valid. Contoh: 0812 3456 7890.",
  password: "Kata sandi minimal 8 karakter.",
  shop_name: "Nama warung terlalu panjang.",
  email: "Format email belum benar.",
};

export default function Register() {
  const [name, setName] = useState("");
  const [hasShop, setHasShop] = useState(false);
  const [shopName, setShopName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();
  const { register } = useAuth();

  async function handleRegister(e) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await register({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim() || null,
        password,
        shop_name: hasShop ? shopName.trim() : null,
      });
      toast?.("Akun berhasil dibuat!");
      navigate("/");
    } catch (err) {
      setError(
        (err.code === "VALIDATION_ERROR" && FIELD_ERRORS[err.field]) ||
          err.message,
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-start bg-gradient-to-b from-[#FBE4E8] via-[#FDF2E9] to-white px-4 py-6 lg:justify-center">
      <Link
        to="/"
        className="mb-4 flex items-center gap-2 self-start text-sm font-medium text-navy hover:underline lg:absolute lg:top-6 lg:left-8 lg:mb-0"
      >
        <ArrowLeft size={18} aria-hidden />
        Kembali ke toko
      </Link>

      <div className="w-full max-w-[440px] rounded-3xl bg-white p-6 shadow-sm sm:p-9">
        <div className="mb-6 text-center">
          <img
            src="/logo.png"
            alt="Tera' Bulen"
            className="mx-auto mb-2 h-14 w-auto object-contain"
          />
          <p className="text-xs text-meta">
            Grosir sembako dan kebutuhan harian
          </p>
        </div>

        <h1 className="mb-1.5 text-xl font-bold text-navy sm:text-2xl">
          Buat akun
        </h1>
        <p className="mb-6 text-xs leading-relaxed text-meta sm:text-sm">
          Akun dipakai untuk mencatat pesanan dan alamat antar.
        </p>

        <form onSubmit={handleRegister} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-navy sm:text-sm">
              Nama
            </label>
            <input
              type="text"
              placeholder="Nama kamu"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="h-11 w-full rounded-field border border-line bg-white px-3.5 text-sm placeholder:text-meta focus:outline-2 focus:outline-navy"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-3 py-1">
            <input
              type="checkbox"
              checked={hasShop}
              onChange={(e) => setHasShop(e.target.checked)}
              className="peer sr-only"
            />
            <span className="relative h-6 w-11 rounded-full bg-slate-300 transition-colors peer-checked:bg-navy after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5" />
            <span className="text-sm font-medium text-navy">
              Saya punya warung / toko
            </span>
          </label>

          {hasShop && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-navy sm:text-sm">
                Nama warung atau toko
              </label>
              <input
                type="text"
                placeholder="Contoh: Warung Berkah"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                required={hasShop}
                className="h-11 w-full rounded-field border border-line bg-white px-3.5 text-sm placeholder:text-meta focus:outline-2 focus:outline-navy"
              />
              <p className="mt-1.5 text-xs leading-relaxed text-meta">
                Harga warung berlaku setelah disetujui toko. Sampai itu kamu
                belanja dengan harga eceran.
              </p>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-navy sm:text-sm">
              Nomor HP
            </label>
            <input
              type="tel"
              placeholder="08xx xxxx xxxx"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              className="h-11 w-full rounded-field border border-line bg-white px-3.5 text-sm placeholder:text-meta focus:outline-2 focus:outline-navy"
            />
            <p className="mt-1.5 text-xs text-meta">
              Toko menghubungi nomor ini soal pesanan.
            </p>
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="mb-1.5 block text-xs font-semibold text-navy sm:text-sm"
            >
              Email (opsional)
            </label>
            <input
              id="register-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="nama@contoh.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-11 w-full rounded-field border border-line bg-white px-3.5 text-sm placeholder:text-meta focus:outline-2 focus:outline-navy"
            />
            <p className="mt-1.5 text-xs text-meta">
              Untuk kabar status pesanan dan masuk. Kami kirim tautan konfirmasi ke email ini. Boleh dikosongkan.
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-navy sm:text-sm">
              Kata sandi
            </label>
            <input
              type="password"
              placeholder="Minimal 8 karakter"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="h-11 w-full rounded-field border border-line bg-white px-3.5 text-sm placeholder:text-meta focus:outline-2 focus:outline-navy"
            />
            <p className="mt-1.5 text-xs text-meta">
              Jangan pakai nomor HP, nama, atau kata sandi umum seperti 12345678.
            </p>
          </div>

          {error && (
            <p role="alert" className="text-sm font-medium text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="btn-primary mt-2 h-11 w-full justify-center rounded-full text-sm font-semibold disabled:opacity-60"
          >
            {submitting ? "Memproses…" : "Buat akun"}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-meta sm:text-sm">
          Sudah punya akun?{" "}
          <Link to="/masuk" className="font-bold text-navy underline">
            Masuk
          </Link>
        </p>
      </div>
    </div>
  );
}
