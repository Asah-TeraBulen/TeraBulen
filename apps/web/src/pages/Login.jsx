import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { ArrowLeft, MapPin } from "lucide-react";
import { useToast } from "../components/ui.jsx";

export default function Login() {
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();

  function handleLogin(e) {
    e.preventDefault();

    // SIMULASI ROLE: Nomor 0811111111 masuk sebagai Pemilik Toko
    const isOwner = phone.trim() === "0811111111";

    const userData = {
      phone: phone.trim(),
      role: isOwner ? "owner" : "buyer",
      name: isOwner ? "Pemilik Toko" : "Pelanggan",
    };

    localStorage.setItem("terabulen_user", JSON.stringify(userData));
    toast?.("Berhasil masuk!");

    if (userData.role === "owner") {
      navigate("/dashboard-pemilik");
    } else {
      navigate("/");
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
            <p className="mt-1.5 text-xs text-meta">
              Lupa kata sandi? Hubungi toko lewat WhatsApp 0821-1885-4212.
            </p>
          </div>

          <button
            type="submit"
            className="btn-primary mt-2 h-11 w-full justify-center rounded-full text-sm font-semibold"
          >
            Masuk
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
        <MapPin size={14} className="shrink-0" aria-hidden />
        Ruko Raoseun House Kav. VII, Jl. Manisi, Kel. Cipadung, Kota Bandung
      </p>
    </div>
  );
}
