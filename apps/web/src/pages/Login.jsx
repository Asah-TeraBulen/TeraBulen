import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { ArrowLeft } from "lucide-react";
import { useToast } from "../components/ui.jsx";
import { useAuth } from "../lib/auth.jsx";
import { formatPhone } from "../lib/format.js";
import { useApi } from "../lib/useApi.js";

export default function Login() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { login } = useAuth();
  const store = useApi("/store").data;

  async function handleLogin(e) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await login(identifier.trim(), password);
      toast?.("Berhasil masuk!");
      // Hanya path internal; "//host" ditolak agar tidak jadi open redirect.
      const from = location.state?.from;
      const back = typeof from === "string" && from.startsWith("/") && !from.startsWith("//") ? from : "/";
      navigate(user.role === "owner" ? "/dashboard-pemilik" : back, { replace: true });
    } catch (err) {
      setError(err.message);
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
          Masuk
        </h1>
        <p className="mb-6 text-xs leading-relaxed text-meta sm:text-sm">
          Masuk untuk memesan dan melihat status pesanan. Pemilik toko juga
          masuk dari sini.
        </p>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-navy sm:text-sm">
              Nomor HP atau email
            </label>
            <input
              type="text"
              autoComplete="username"
              placeholder="Nomor atau email"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              required
              className="h-11 w-full rounded-field border border-line bg-white px-3.5 text-sm placeholder:text-meta focus:outline-2 focus:outline-navy"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-navy sm:text-sm">
              Kata sandi
            </label>
            <div className="relative flex items-center">
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Kata sandi"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="h-11 w-full rounded-field border border-line bg-white pr-24 pl-3.5 text-sm placeholder:text-meta focus:outline-2 focus:outline-navy"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 text-xs font-medium text-navy underline"
              >
                {showPassword ? "Sembunyikan" : "Tampilkan"}
              </button>
            </div>
            {store?.whatsapp && (
              <p className="mt-1.5 text-xs text-meta">
                Lupa kata sandi? Hubungi toko lewat WhatsApp{" "}
                <a href={`https://wa.me/${store.whatsapp}`} className="font-medium text-navy underline">
                  {formatPhone(store.whatsapp)}
                </a>
                .
              </p>
            )}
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
            {submitting ? "Memproses…" : "Masuk"}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-meta sm:text-sm">
          Belum punya akun?{" "}
          <Link to="/daftar" className="font-bold text-navy underline">
            Daftar
          </Link>
        </p>
      </div>

      <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-xs text-meta">
        Ruko Raoseun House Kav. VII, Jl. Manisi, Kel. Cipadung, Kota Bandung
      </p>
    </div>
  );
}
