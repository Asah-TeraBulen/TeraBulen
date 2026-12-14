import { getCart } from "../lib/cart.js";
import { useEffect, useRef, useState } from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router";
import {
  ChevronDown,
  House,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  MapPin,
  ReceiptText,
  Search,
  ShoppingCart,
  User,
  X,
} from "lucide-react";
import { useApi } from "../lib/useApi.js";
import { isOwner, OWNER_SHOP_BLOCKED, useAuth } from "../lib/auth.js";
import { useToast } from "./toast.js";
import { formatPhone, hoursToday } from "../lib/format.js";
import ChatbotWidget from "./ChatbotWidget.jsx";
import { useBump } from "../lib/motion.js";

export default function Layout() {
  const store = useApi("/store");
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  async function handleLogout() {
    await logout();
    navigate("/masuk");
  }

  return (
    <div className="bg-buyer flex min-h-dvh flex-col">
      <Header user={user} onLogout={handleLogout} />
      <main className="flex-1 pb-24 lg:pb-0">
        <Outlet context={{ store: store.data, user }} />
      </main>
      <ChatbotWidget />
      <Footer store={store.data} />
      <BottomNav user={user} />
    </div>
  );
}

// Ikon keranjang tetap tampil untuk pemilik (melihat toko seperti pembeli), tapi tidak bisa dibuka.
function useBlockOwnerCart(user) {
  const toast = useToast();
  return (e) => {
    if (!isOwner(user)) return;
    e.preventDefault();
    toast?.(OWNER_SHOP_BLOCKED);
  };
}

function useCartCount() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const sync = () => setCount(getCart().reduce((sum, item) => sum + item.qty, 0));
    sync();
    window.addEventListener("cart-updated", sync);
    return () => window.removeEventListener("cart-updated", sync);
  }, []);
  return count;
}

function Header({ user, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const cartCount = useCartCount();
  const badgeRef = useBump(cartCount);
  const blockOwnerCart = useBlockOwnerCart(user);
  const initial = user?.name ? user.name.charAt(0).toUpperCase() : "A";

  return (
    <header className="sticky top-3 z-20 mt-3 px-4">
      <div className="page flex items-center gap-3 rounded-full border border-line bg-white py-2 shadow-soft lg:gap-5 lg:py-3">
        <Link to="/" className="shrink-0">
          <img
            src="/logo.png"
            alt="Tera Bulen"
            width="640"
            height="244"
            className="h-8 w-auto sm:h-10 lg:h-11"
          />
        </Link>

        <nav
          aria-label="Navigasi utama"
          className="hidden items-center gap-5 lg:flex"
        >
          <TopLink to="/" end>
            Beranda
          </TopLink>
          <TopLink to="/katalog">Katalog</TopLink>
        </nav>

        <SearchBox />

        {user && (
          <Link
            to="/checkout"
            onClick={blockOwnerCart}
            className="hidden items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-2 text-xs font-medium text-navy hover:bg-slate-50 xl:inline-flex"
          >
            <MapPin size={15} className="text-meta" aria-hidden />
            <span className="max-w-[140px] truncate">
              Antar ke: {user.address || "Atur alamat"}
            </span>
          </Link>
        )}

        <Link
          to="/keranjang"
          onClick={blockOwnerCart}
          className="relative flex size-10 items-center justify-center rounded-full border border-line bg-white text-navy hover:bg-slate-50"
          aria-label="Keranjang"
        >
          <ShoppingCart size={18} aria-hidden />
          {cartCount > 0 && (
            <span ref={badgeRef} className="absolute -top-1.5 -right-1.5 flex min-w-5 items-center justify-center rounded-full bg-navy px-1.5 py-0.5 text-[10px] font-bold text-white">
              {cartCount}
            </span>
          )}
        </Link>

        {user ? (
          <div className="relative hidden lg:block">
            <button
              type="button"
              aria-label="Menu akun"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(!menuOpen)}
              className="flex items-center gap-1.5 rounded-full border border-line bg-white py-1 pr-2.5 pl-1.5 hover:bg-slate-50"
            >
              <span className="flex size-7 items-center justify-center rounded-full bg-[#FBE4E8] text-xs font-bold text-navy">
                {initial}
              </span>
              <ChevronDown size={15} className="text-meta" aria-hidden />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-48 origin-top-right rounded-2xl border border-line bg-white p-2 shadow-lg transition-[opacity,scale] duration-150 ease-out starting:scale-[.97] starting:opacity-0">
                <div className="border-b border-line px-3 py-2">
                  <p className="truncate text-xs font-bold text-navy">
                    {user.name}
                  </p>
                  <p className="text-[11px] text-meta">{user.phone}</p>
                </div>

                <Link
                  to="/akun"
                  onClick={() => setMenuOpen(false)}
                  className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-navy hover:bg-slate-50"
                >
                  <User size={14} /> Akun saya
                </Link>

                <Link
                  to="/pesanan"
                  onClick={() => setMenuOpen(false)}
                  className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-navy hover:bg-slate-50"
                >
                  <ReceiptText size={14} /> Pesanan saya
                </Link>

                {user.role === "owner" && (
                  <Link
                    to="/dashboard-pemilik"
                    onClick={() => setMenuOpen(false)}
                    className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-navy hover:bg-slate-50"
                  >
                    <LayoutDashboard size={14} /> Dashboard toko
                  </Link>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onLogout();
                  }}
                  className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"
                >
                  <LogOut size={14} /> Keluar
                </button>
              </div>
            )}
          </div>
        ) : (
          <Link to="/masuk" className="btn-primary hidden lg:inline-flex">
            Masuk
          </Link>
        )}
      </div>
    </header>
  );
}

function TopLink(props) {
  return (
    <NavLink
      {...props}
      className={({ isActive }) =>
        `text-sm transition-colors ${isActive ? "font-bold text-navy" : "font-medium text-meta hover:text-navy"}`
      }
    />
  );
}

function SearchBox() {
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const onCatalog = pathname === "/katalog";
  const urlQ = onCatalog ? (params.get("q") ?? "") : "";
  const [text, setText] = useState(urlQ);
  const [syncedQ, setSyncedQ] = useState(urlQ);
  const timer = useRef();

  // Kata kunci di URL berubah (mis. tombol kembali): kolom ikut, diatur saat render supaya tidak render dua kali.
  if (syncedQ !== urlQ) {
    setSyncedQ(urlQ);
    setText(urlQ);
  }

  function go(value) {
    const next = new URLSearchParams(onCatalog ? params : undefined);
    if (value.trim()) next.set("q", value.trim());
    else next.delete("q");
    navigate(`/katalog?${next}`, { replace: onCatalog });
  }

  function onChange(e) {
    setText(e.target.value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => go(e.target.value), 300);
  }

  return (
    <form
      role="search"
      className="relative min-w-0 flex-1 lg:mx-auto lg:max-w-md"
      onSubmit={(e) => {
        e.preventDefault();
        clearTimeout(timer.current);
        go(text);
      }}
    >
      <Search
        size={18}
        className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-meta"
        aria-hidden
      />
      <input
        type="search"
        value={text}
        onChange={onChange}
        placeholder="Cari barang, misal: minyak goreng"
        aria-label="Cari barang"
        className="h-10 w-full text-ellipsis rounded-full border border-line bg-white pr-10 pl-10 text-sm placeholder:text-meta focus:outline-2 focus:outline-navy [&::-webkit-search-cancel-button]:hidden"
      />
      {text && (
        <button
          type="button"
          aria-label="Hapus kata kunci"
          onClick={() => {
            setText("");
            clearTimeout(timer.current);
            go("");
          }}
          className="absolute top-0 right-0 flex size-10 items-center justify-center text-meta"
        >
          <X size={16} aria-hidden />
        </button>
      )}
    </form>
  );
}

function Footer({ store }) {
  if (!store) return null;
  const hours = hoursToday(store.opening_hours);
  return (
    <footer className="hidden bg-cream text-meta lg:block">
      <p className="page flex flex-wrap gap-x-6 gap-y-1 py-6">
        <span>{store.address}</span>
        {hours && <span>Buka {hours}</span>}
        <a href={`https://wa.me/${store.whatsapp}`} className="hover:text-navy">
          WhatsApp {formatPhone(store.whatsapp)}
        </a>
        <Link to="/panduan" className="hover:text-navy">
          Cara belanja
        </Link>
      </p>
    </footer>
  );
}

// C-03: Beranda, Katalog, Keranjang, Akun. Pesanan saya dan Keluar ada di Akun saya.
function BottomNav({ user }) {
  const cartCount = useCartCount();
  const blockOwnerCart = useBlockOwnerCart(user);
  return (
    <nav
      aria-label="Navigasi bawah"
      className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <BottomLink to="/" end icon={House} label="Beranda" />
      <BottomLink to="/katalog" icon={LayoutGrid} label="Katalog" />
      <BottomLink to="/keranjang" icon={ShoppingCart} label="Keranjang" badge={cartCount} onClick={blockOwnerCart} />
      <BottomLink to={user ? "/akun" : "/masuk"} icon={User} label="Akun" />
    </nav>
  );
}

function BottomLink({ to, end, icon: Icon, label, badge = 0, onClick }) {
  const badgeRef = useBump(badge);
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onClick}
      className={({ isActive }) =>
        `flex h-14 flex-col items-center justify-center gap-0.5 text-meta-d ${isActive ? "font-bold text-navy" : "text-meta"}`
      }
    >
      {({ isActive }) => (
        <>
          <span className={`relative flex h-7 w-12 items-center justify-center rounded-full ${isActive ? "bg-rose-tint" : ""}`}>
            <Icon size={22} strokeWidth={isActive ? 2.25 : 1.75} aria-hidden />
            {badge > 0 && (
              <span ref={badgeRef} aria-hidden className="absolute -top-1 right-0 flex min-w-5 items-center justify-center rounded-full bg-navy px-1.5 py-0.5 text-[10px] font-bold text-white">
                {badge}
              </span>
            )}
          </span>
          {label}
          {badge > 0 && <span className="sr-only">, {badge} barang</span>}
        </>
      )}
    </NavLink>
  );
}
