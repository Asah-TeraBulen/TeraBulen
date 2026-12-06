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
  LayoutGrid,
  LogIn,
  LogOut,
  MapPin,
  ReceiptText,
  Search,
  ShoppingCart,
  User,
  X,
} from "lucide-react";
import { useApi } from "../lib/useApi.js";
import { useAuth } from "../lib/auth.jsx";
import { formatPhone, hoursToday } from "../lib/format.js";
import ChatbotWidget from "./ChatbotWidget.jsx";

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
      <BottomNav user={user} onLogout={handleLogout} />
    </div>
  );
}

function Header({ user, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const initial = user?.name ? user.name.charAt(0).toUpperCase() : "A";

  useEffect(() => {
    const syncCart = () => {
      const total = getCart().reduce((sum, item) => sum + item.qty, 0);
      setCartCount(total);
    };
    syncCart();
    window.addEventListener("cart-updated", syncCart);
    return () => window.removeEventListener("cart-updated", syncCart);
  }, []);

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-white">
      <div className="page flex flex-wrap items-center gap-x-3 gap-y-3 py-3 lg:flex-nowrap lg:gap-5">
        <Link to="/" className="mr-auto shrink-0 lg:mr-0">
          <img
            src="/logo.png"
            alt="Tera Bulen"
            width="640"
            height="244"
            className="h-10 w-auto lg:h-11"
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
          <CategoryMenu />
        </nav>

        <SearchBox />

        {user && (
          <Link
            to="/checkout"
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
          className="relative flex size-10 items-center justify-center rounded-full border border-line bg-white text-navy hover:bg-slate-50"
          aria-label="Keranjang"
        >
          <ShoppingCart size={18} aria-hidden />
          {cartCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 flex min-w-5 items-center justify-center rounded-full bg-navy px-1.5 py-0.5 text-[10px] font-bold text-white">
              {cartCount}
            </span>
          )}
        </Link>

        {user ? (
          <div className="relative hidden lg:block">
            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              className="flex items-center gap-1.5 rounded-full border border-line bg-white py-1 pr-2.5 pl-1.5 hover:bg-slate-50"
            >
              <span className="flex size-7 items-center justify-center rounded-full bg-[#FBE4E8] text-xs font-bold text-navy">
                {initial}
              </span>
              <ChevronDown size={15} className="text-meta" aria-hidden />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-48 rounded-2xl border border-line bg-white p-2 shadow-lg">
                <div className="border-b border-line px-3 py-2">
                  <p className="truncate text-xs font-bold text-navy">
                    {user.name}
                  </p>
                  <p className="text-[11px] text-meta">{user.phone}</p>
                </div>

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
                    <User size={14} /> Dasbor Pemilik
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

// C-01: dropdown Kategori di navbar desktop, isinya dari /categories.
function CategoryMenu() {
  const categories = useApi("/categories").data ?? [];
  const [open, setOpen] = useState(false);
  const ref = useRef();

  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (
        e.key === "Escape" ||
        (e.type === "pointerdown" && !ref.current?.contains(e.target))
      )
        setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen(!open)}
        className={`flex items-center gap-1 text-sm transition-colors hover:text-navy ${open ? "font-bold text-navy" : "font-medium text-meta"}`}
      >
        Kategori
        <ChevronDown
          size={15}
          className={`transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      {open && (
        <ul className="absolute top-full left-0 z-30 mt-3 w-64 rounded-card bg-white p-2 shadow-soft">
          {categories.length === 0 && (
            <li className="px-3 py-2 text-meta">Kategori belum bisa dimuat.</li>
          )}
          {categories.map((c) => (
            <li key={c.id}>
              <Link
                to={`/katalog?kategori=${c.id}`}
                onClick={() => setOpen(false)}
                className="flex items-center justify-between gap-2 rounded-field px-3 py-2 text-navy hover:bg-rose-tint"
              >
                {c.name}
                <span className="text-meta-d text-meta tabular-nums">
                  {c.product_count}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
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
  const timer = useRef();

  useEffect(() => setText(urlQ), [urlQ]);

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
      className="relative order-last w-full lg:order-none lg:mx-auto lg:max-w-md"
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
        className="h-10 w-full rounded-full border border-line bg-white pr-10 pl-10 text-sm placeholder:text-meta focus:outline-2 focus:outline-navy [&::-webkit-search-cancel-button]:hidden"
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
      </p>
    </footer>
  );
}

function BottomNav({ user, onLogout }) {
  return (
    <nav
      aria-label="Navigasi bawah"
      className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <NavLink
        to="/"
        end
        className={({ isActive }) =>
          `flex h-14 flex-col items-center justify-center gap-0.5 text-meta-d ${isActive ? "font-bold text-navy" : "text-meta"}`
        }
      >
        {({ isActive }) => (
          <>
            <House size={22} strokeWidth={isActive ? 2.25 : 1.75} aria-hidden />
            Beranda
          </>
        )}
      </NavLink>

      <NavLink
        to="/katalog"
        className={({ isActive }) =>
          `flex h-14 flex-col items-center justify-center gap-0.5 text-meta-d ${isActive ? "font-bold text-navy" : "text-meta"}`
        }
      >
        {({ isActive }) => (
          <>
            <LayoutGrid
              size={22}
              strokeWidth={isActive ? 2.25 : 1.75}
              aria-hidden
            />
            Katalog
          </>
        )}
      </NavLink>

      <NavLink
        to="/pesanan"
        className={({ isActive }) =>
          `flex h-14 flex-col items-center justify-center gap-0.5 text-meta-d ${isActive ? "font-bold text-navy" : "text-meta"}`
        }
      >
        {({ isActive }) => (
          <>
            <ReceiptText
              size={22}
              strokeWidth={isActive ? 2.25 : 1.75}
              aria-hidden
            />
            Pesanan
          </>
        )}
      </NavLink>

      {user ? (
        <button
          type="button"
          onClick={onLogout}
          className="flex h-14 flex-col items-center justify-center gap-0.5 text-meta-d text-meta hover:text-navy"
        >
          <LogOut size={22} strokeWidth={1.75} aria-hidden />
          Keluar
        </button>
      ) : (
        <NavLink
          to="/masuk"
          className={({ isActive }) =>
            `flex h-14 flex-col items-center justify-center gap-0.5 text-meta-d ${isActive ? "font-bold text-navy" : "text-meta"}`
          }
        >
          {({ isActive }) => (
            <>
              <LogIn
                size={22}
                strokeWidth={isActive ? 2.25 : 1.75}
                aria-hidden
              />
              Masuk
            </>
          )}
        </NavLink>
      )}
    </nav>
  );
}
