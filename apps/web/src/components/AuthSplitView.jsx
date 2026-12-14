import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  Phone,
  Store,
  User,
} from "lucide-react";
import { useToast } from "./toast.js";
import { useAuth } from "../lib/auth.js";
import { formatPhone } from "../lib/format.js";
import { useApi } from "../lib/useApi.js";

const FIELD_ERRORS = {
  name: "Nama wajib diisi.",
  phone: "Nomor HP tidak valid. Contoh: 0812 3456 7890.",
  password: "Kata sandi minimal 8 karakter.",
  shop_name: "Nama warung terlalu panjang.",
  email: "Format email belum benar.",
};

export default function AuthSplitView({ initialMode = "login" }) {
  const [mode, setMode] = useState(initialMode);
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { login, register } = useAuth();
  const store = useApi("/store").data;

  // State Masuk
  const [identifier, setIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  // State Daftar
  const [name, setName] = useState("");
  const [hasShop, setHasShop] = useState(false);
  const [shopName, setShopName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regPasswordConfirm, setRegPasswordConfirm] = useState("");
  const [showRegPass, setShowRegPass] = useState(false);

  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  function switchTab(nextMode) {
    setMode(nextMode);
    setError(null);
    navigate(nextMode === "login" ? "/masuk" : "/daftar", {
      replace: true,
      state: location.state,
    });
  }

  async function handleLogin(e) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await login(identifier.trim(), loginPassword);
      toast?.("Berhasil masuk!");
      // Hanya path internal; "//host" ditolak agar tidak jadi open redirect.
      const from = location.state?.from;
      const back =
        typeof from === "string" &&
        from.startsWith("/") &&
        !from.startsWith("//")
          ? from
          : "/";
      navigate(user.role === "owner" ? "/dashboard-pemilik" : back, {
        replace: true,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    setError(null);
    if (regPassword !== regPasswordConfirm) {
      setError("Konfirmasi kata sandi tidak sama.");
      return;
    }
    setSubmitting(true);
    try {
      await register({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim() || null,
        password: regPassword,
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
    <div className="relative flex min-h-dvh flex-col justify-between bg-[#FDF3F4] px-5 py-6 sm:px-10 lg:px-16">
      {/* Header Pojok Kiri Atas */}
      <div className="flex items-center justify-between">
        <Link
          to="/"
          aria-label="Kembali ke beranda Tera' Bulen"
          className="inline-flex items-center gap-2.5 text-sm font-bold text-navy transition hover:opacity-80"
        >
          <ArrowLeft size={18} aria-hidden />
          <img
            src="/logo.png"
            alt="Tera' Bulen"
            className="h-9 w-auto object-contain"
          />
        </Link>
      </div>

      {/* Konten Utama 2 Kolom */}
      <div className="mx-auto my-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 py-8 lg:grid-cols-12 lg:gap-12">
        {/* KOLOM KIRI: Branding TeraBulen */}
        <div className="flex flex-col items-center text-center lg:col-span-6">
          <img
            src="/logo.png"
            alt="Tera' Bulen Grosir Sembako"
            className="h-28 w-auto object-contain sm:h-36"
          />

          <h1 className="mt-6 max-w-md text-xl leading-snug font-bold text-[#2D2A2E] sm:text-2xl">
            Belanja grosir sembako lebih mudah &amp; hemat
          </h1>
          <p className="mt-3 max-w-md text-xs leading-relaxed text-meta sm:text-sm">
            Pesan kebutuhan harian maupun stok warung langsung dari rumah. Harga
            transparan, stok terpantau, siap antar ke alamatmu atau ambil
            langsung di toko.
          </p>

          <p className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-white/75 px-4 py-1.5 text-[11px] font-medium text-meta shadow-2xs">
            <MapPin size={13} className="shrink-0 text-navy" aria-hidden />
            Ruko Raoseun House Kav. VII, Jl. Manisi, Kel. Cipadung, Kota Bandung
          </p>
        </div>

        {/* KOLOM KANAN: Kartu Putih Masuk / Daftar */}
        <div className="flex justify-center lg:col-span-6">
          <div className="w-full max-w-[440px] rounded-[28px] bg-white p-6 shadow-[0_14px_40px_-15px_rgba(24,34,64,0.12)] sm:p-8">
            <h2 className="text-2xl font-bold text-[#1E1E24]">
              Selamat datang
            </h2>
            <p className="mt-1 text-xs text-meta sm:text-sm">
              Masuk atau buat akun untuk melanjutkan belanja
            </p>

            {/* Tab Switcher: Masuk / Daftar */}
            <div className="mt-5 grid grid-cols-2 rounded-xl bg-[#FBE8EB] p-1">
              <button
                type="button"
                onClick={() => switchTab("login")}
                className={`rounded-lg py-2 text-xs font-bold transition-all sm:text-sm ${
                  mode === "login"
                    ? "bg-white text-navy shadow-xs"
                    : "text-navy/70 hover:text-navy"
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => switchTab("register")}
                className={`rounded-lg py-2 text-xs font-bold transition-all sm:text-sm ${
                  mode === "register"
                    ? "bg-white text-navy shadow-xs"
                    : "text-navy/70 hover:text-navy"
                }`}
              >
                Daftar
              </button>
            </div>

            {/* FORM MASUK */}
            {mode === "login" && (
              <form onSubmit={handleLogin} className="mt-5 space-y-4 transition-[opacity,translate] duration-200 ease-out starting:translate-y-1 starting:opacity-0">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#2D2A2E]">
                    Nomor HP atau email
                  </label>
                  <div className="relative flex items-center">
                    <User
                      size={16}
                      className="pointer-events-none absolute left-3.5 text-meta"
                      aria-hidden
                    />
                    <input
                      type="text"
                      autoComplete="username"
                      placeholder="Nomor atau email"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      required
                      className="h-11 w-full rounded-xl border border-line bg-white pr-3.5 pl-10 text-sm text-navy placeholder:text-meta/70 focus:outline-2 focus:outline-navy"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#2D2A2E]">
                    Kata sandi
                  </label>
                  <div className="relative flex items-center">
                    <Lock
                      size={16}
                      className="pointer-events-none absolute left-3.5 text-meta"
                      aria-hidden
                    />
                    <input
                      type={showLoginPass ? "text" : "password"}
                      placeholder="••••••••"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      required
                      className="h-11 w-full rounded-xl border border-line bg-white pr-10 pl-10 text-sm text-navy placeholder:text-meta/70 focus:outline-2 focus:outline-navy"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPass(!showLoginPass)}
                      aria-label={
                        showLoginPass
                          ? "Sembunyikan kata sandi"
                          : "Tampilkan kata sandi"
                      }
                      className="absolute right-3 text-meta hover:text-navy"
                    >
                      {showLoginPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
                  <label className="flex cursor-pointer items-center gap-2 text-meta select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="size-3.5 rounded border-line accent-navy"
                    />
                    <span>Ingat saya</span>
                  </label>

                  {store?.whatsapp && (
                    <a
                      href={`https://wa.me/${store.whatsapp}`}
                      target="_blank"
                      rel="noreferrer"
                      title={`Hubungi toko: ${formatPhone(store.whatsapp)}`}
                      className="font-medium text-meta hover:text-navy hover:underline"
                    >
                      Lupa kata sandi?
                    </a>
                  )}
                </div>

                {error && (
                  <p
                    role="alert"
                    className="text-xs font-semibold text-red-700"
                  >
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-bold disabled:opacity-60"
                >
                  <span>{submitting ? "Memproses…" : "Lanjutkan"}</span>
                  {!submitting && <ArrowRight size={16} aria-hidden />}
                </button>
              </form>
            )}

            {/* FORM DAFTAR */}
            {mode === "register" && (
              <form onSubmit={handleRegister} className="mt-5 space-y-3.5 transition-[opacity,translate] duration-200 ease-out starting:translate-y-1 starting:opacity-0">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#2D2A2E]">
                    Nama
                  </label>
                  <div className="relative flex items-center">
                    <User
                      size={16}
                      className="pointer-events-none absolute left-3.5 text-meta"
                      aria-hidden
                    />
                    <input
                      type="text"
                      placeholder="Nama Lengkap"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      className="h-10 w-full rounded-xl border border-line bg-white pr-3.5 pl-10 text-sm text-navy placeholder:text-meta/70 focus:outline-2 focus:outline-navy"
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-line/80 bg-[#FDF9FA] px-3 py-2.5">
                  <label className="flex cursor-pointer items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-xs font-semibold text-navy">
                      <Store size={15} className="text-navy" aria-hidden />
                      Saya punya warung / toko
                    </span>
                    <input
                      type="checkbox"
                      checked={hasShop}
                      onChange={(e) => setHasShop(e.target.checked)}
                      className="peer sr-only"
                    />
                    <span className="relative h-5 w-9 shrink-0 rounded-full bg-slate-300 transition-colors peer-checked:bg-navy after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-4" />
                  </label>

                  {hasShop && (
                    <div className="mt-2.5">
                      <input
                        type="text"
                        placeholder="Contoh: Warung Berkah"
                        value={shopName}
                        onChange={(e) => setShopName(e.target.value)}
                        required={hasShop}
                        className="h-9 w-full rounded-lg border border-line bg-white px-3 text-xs text-navy placeholder:text-meta focus:outline-2 focus:outline-navy"
                      />
                      <p className="mt-1 text-[11px] leading-snug text-meta">
                        Harga warung berlaku setelah disetujui toko. Sampai itu
                        kamu belanja dengan harga eceran.
                      </p>
                    </div>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-[#2D2A2E]">
                    Nomor HP
                  </label>
                  <div className="relative flex items-center">
                    <Phone
                      size={16}
                      className="pointer-events-none absolute left-3.5 text-meta"
                      aria-hidden
                    />
                    <input
                      type="tel"
                      placeholder="081234567890"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                      className="h-10 w-full rounded-xl border border-line bg-white pr-3.5 pl-10 text-sm text-navy placeholder:text-meta/70 focus:outline-2 focus:outline-navy"
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-meta">
                    Toko menghubungi nomor ini soal pesanan.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="register-email"
                    className="mb-1 block text-xs font-bold text-[#2D2A2E]"
                  >
                    Email{" "}
                    <span className="font-normal text-meta">(opsional)</span>
                  </label>
                  <div className="relative flex items-center">
                    <Mail
                      size={16}
                      className="pointer-events-none absolute left-3.5 text-meta"
                      aria-hidden
                    />
                    <input
                      id="register-email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      placeholder="email@gmail.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="h-10 w-full rounded-xl border border-line bg-white pr-3.5 pl-10 text-sm text-navy placeholder:text-meta/70 focus:outline-2 focus:outline-navy"
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-meta">
                    Tautan konfirmasi akan dikirimkan ke email ini.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="register-password"
                    className="mb-1 block text-xs font-bold text-[#2D2A2E]"
                  >
                    Kata sandi
                  </label>
                  <div className="relative flex items-center">
                    <Lock
                      size={16}
                      className="pointer-events-none absolute left-3.5 text-meta"
                      aria-hidden
                    />
                    <input
                      id="register-password"
                      type={showRegPass ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="Minimal 8 karakter"
                      minLength={8}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      required
                      className="h-10 w-full rounded-xl border border-line bg-white pr-10 pl-10 text-sm text-navy placeholder:text-meta/70 focus:outline-2 focus:outline-navy"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPass(!showRegPass)}
                      aria-label={
                        showRegPass
                          ? "Sembunyikan kata sandi"
                          : "Tampilkan kata sandi"
                      }
                      className="absolute right-3 text-meta hover:text-navy"
                    >
                      {showRegPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  <p className="mt-1 text-[11px] text-meta">
                    Jangan gunakan kata sandi umum seperti 12345678.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="register-password-confirm"
                    className="mb-1 block text-xs font-bold text-[#2D2A2E]"
                  >
                    Ulangi kata sandi
                  </label>
                  <div className="relative flex items-center">
                    <Lock
                      size={16}
                      className="pointer-events-none absolute left-3.5 text-meta"
                      aria-hidden
                    />
                    <input
                      id="register-password-confirm"
                      type={showRegPass ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="Ketik ulang kata sandi"
                      value={regPasswordConfirm}
                      onChange={(e) => setRegPasswordConfirm(e.target.value)}
                      required
                      className="h-10 w-full rounded-xl border border-line bg-white pr-3.5 pl-10 text-sm text-navy placeholder:text-meta/70 focus:outline-2 focus:outline-navy"
                    />
                  </div>
                </div>

                {error && (
                  <p
                    role="alert"
                    className="text-xs font-semibold text-red-700"
                  >
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-bold disabled:opacity-60"
                >
                  <span>{submitting ? "Memproses…" : "Buat akun"}</span>
                  {!submitting && <ArrowRight size={16} aria-hidden />}
                </button>
              </form>
            )}

            {/* Footer Kartu */}
            <p className="mt-5 text-center text-[11px] leading-relaxed text-meta">
              Dengan melanjutkan, Anda menyetujui{" "}
              <span className="font-semibold text-navy">Ketentuan Layanan</span>{" "}
              dan{" "}
              <span className="font-semibold text-navy">Kebijakan Privasi</span>{" "}
              Tera’ Bulen.
            </p>
          </div>
        </div>
      </div>

      <div className="h-2" />
    </div>
  );
}
