import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useAuth } from "../lib/auth.jsx";
import {
  Bell,
  LayoutGrid,
  LogOut,
  Package,
  ReceiptText,
  Store,
} from "lucide-react";

export default function OwnerDashboard() {
  const navigate = useNavigate();
  const [activeMenu, setActiveMenu] = useState("dasbor");
  const [showNotif, setShowNotif] = useState(false);

  const { logout } = useAuth();

  async function handleLogout() {
    await logout();
    navigate("/masuk");
  }

  const navItems = [
    { id: "dasbor", label: "Dasbor", Icon: LayoutGrid },
    { id: "pesanan", label: "Pesanan", Icon: ReceiptText, badge: 3 },
    { id: "produk", label: "Produk", Icon: Package },
    { id: "warung", label: "Akun warung", Icon: Store, badge: 2 },
  ];

  // Data simulasi; ganti dengan /admin/dashboard dan /admin/orders.
  const pendingOrders = [
    {
      id: "1042",
      buyer: "Ibu Siti Aminah",
      total: "Rp 185.000",
      method: "Antar · ± 1,8 km",
      time: "5 mnt lalu",
    },
    {
      id: "1041",
      buyer: "Warung Berkah",
      total: "Rp 640.000",
      method: "Ambil di toko",
      time: "18 mnt lalu",
    },
    {
      id: "1040",
      buyer: "Pak Dedi",
      total: "Rp 92.500",
      method: "Antar · ± 2,4 km",
      time: "32 mnt lalu",
    },
  ];

  const lowStocks = [
    { name: "Minyak Goreng Bimoli 2L", unit: "Pouch", stock: 0 },
    { name: "Beras Ramos Setra 5kg", unit: "Karung", stock: 3 },
    { name: "Gula Pasir Gulaku 1kg", unit: "Bungkus", stock: 4 },
    { name: "Telur Ayam Negeri", unit: "Tray (30 butir)", stock: 2 },
    { name: "Indomie Goreng Dus", unit: "Karton", stock: 5 },
  ];

  const topProducts = [
    { name: "Minyak Goreng 1L", sold: 142, percent: 90 },
    { name: "Beras Premium 5kg", sold: 118, percent: 75 },
    { name: "Gula Pasir 1kg", sold: 94, percent: 60 },
    { name: "Telur Ayam 1kg", sold: 76, percent: 48 },
    { name: "Kopi Kapal Api Renteng", sold: 52, percent: 33 },
  ];

  const todayText = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  return (
    <div className="flex min-h-dvh flex-col bg-[#FAF7F2] pb-20 text-navy lg:flex-row lg:pb-0">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-line bg-white px-4 py-6 lg:flex">
        <div className="mb-8 px-2">
          <img src="/logo.png" alt="Tera' Bulen" className="h-11 w-auto" />
          <p className="mt-1 text-xs font-medium text-meta">Pemilik</p>
        </div>

        <nav className="flex-1 space-y-1.5">
          {navItems.map(({ id, label, Icon, badge }) => {
            const active = activeMenu === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveMenu(id)}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#FBE4E8] font-bold text-navy"
                    : "text-meta hover:bg-slate-50 hover:text-navy"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon size={18} aria-hidden />
                  {label}
                </span>
                {badge && (
                  <span className="flex size-5 items-center justify-center rounded-full bg-navy text-[11px] font-bold text-white">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto space-y-1 border-t border-line pt-4">
          <Link
            to="/"
            className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-meta hover:bg-slate-50 hover:text-navy"
          >
            <Store size={18} aria-hidden />
            Lihat toko
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-meta hover:bg-rose-50 hover:text-rose-600"
          >
            <LogOut size={18} aria-hidden />
            Keluar
          </button>
        </div>
      </aside>

      <main className="flex-1 px-4 py-6 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-5xl">
          <div className="relative mb-8 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-navy">Dasbor</h1>
              <p className="mt-0.5 text-xs text-meta sm:text-sm">{todayText}</p>
            </div>

            <div className="relative flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowNotif(!showNotif)}
                className="flex items-center gap-2 rounded-xl bg-[#FBE4E8] px-4 py-2.5 text-xs font-semibold text-navy transition hover:brightness-95 sm:text-sm"
              >
                <Bell size={16} aria-hidden />
                <span>3 pesanan baru</span>
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="rounded-xl border border-line bg-white p-2.5 text-meta lg:hidden"
                aria-label="Keluar"
              >
                <LogOut size={16} />
              </button>

              {showNotif && (
                <div className="absolute top-12 right-0 z-30 w-80 rounded-2xl border border-line bg-white p-4 shadow-lg sm:w-96">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-sm font-bold text-navy">
                      Notifikasi
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowNotif(false)}
                      className="text-xs font-medium text-meta underline hover:text-navy"
                    >
                      Tandai sudah dibaca
                    </button>
                  </div>
                  <div className="space-y-2">
                    {pendingOrders.map((o, idx) => (
                      <div
                        key={o.id}
                        className={`rounded-xl p-3 text-xs ${idx === 0 ? "bg-[#FBE4E8]/60" : "hover:bg-slate-50"}`}
                      >
                        <p className="font-semibold text-navy">
                          Pesanan baru #{o.id} dari {o.buyer}
                        </p>
                        <p className="mt-0.5 text-meta">
                          {o.total} · {o.time}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <section className="mb-8">
            <h2 className="text-base font-bold text-navy">
              Perlu diverifikasi
            </h2>
            <p className="mb-3 text-xs text-meta">
              Bukti bayar yang belum kamu cek. Pesanan baru muncul di sini.
            </p>

            <div className="overflow-x-auto rounded-2xl bg-white p-4 shadow-xs sm:p-5">
              <table className="w-full min-w-[540px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs font-medium text-meta">
                    <th className="pb-3">No. pesanan</th>
                    <th className="pb-3">Pembeli</th>
                    <th className="pb-3">Total</th>
                    <th className="pb-3">Cara terima</th>
                    <th className="pb-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {pendingOrders.map((order) => (
                    <tr key={order.id} className="text-xs sm:text-sm">
                      <td className="py-3.5 font-semibold text-navy">
                        #{order.id}
                      </td>
                      <td className="py-3.5 text-navy">{order.buyer}</td>
                      <td className="py-3.5 font-bold text-navy">
                        {order.total}
                      </td>
                      <td className="py-3.5 text-meta">{order.method}</td>
                      <td className="py-3.5 text-right">
                        <span className="mr-4 text-xs text-meta">
                          {order.time}
                        </span>
                        <button
                          type="button"
                          className="font-semibold text-navy underline"
                        >
                          Periksa
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section>
              <div className="mb-3 flex items-baseline justify-between">
                <div>
                  <h2 className="text-base font-bold text-navy">
                    Stok menipis
                  </h2>
                  <p className="text-xs text-meta">
                    Produk yang stoknya sama atau di bawah batas.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveMenu("produk")}
                  className="text-xs font-semibold text-navy underline"
                >
                  Lihat semua
                </button>
              </div>

              <div className="divide-y divide-line rounded-2xl bg-white px-5 py-2 shadow-xs">
                {lowStocks.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between py-3.5"
                  >
                    <div>
                      <p className="text-sm font-semibold text-navy">
                        {item.name}
                      </p>
                      <p className="text-xs text-meta">{item.unit}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      {item.stock === 0 ? (
                        <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                          Habis
                        </span>
                      ) : (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                          Sisa {item.stock}
                        </span>
                      )}
                      <button
                        type="button"
                        className="text-xs font-semibold text-navy underline"
                      >
                        Ubah stok
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <div className="mb-3">
                <h2 className="text-base font-bold text-navy">
                  Paling sering dibeli
                </h2>
                <p className="text-xs text-meta">
                  30 hari terakhir, dari skrip analitik.
                </p>
              </div>

              <div className="space-y-4 rounded-2xl bg-white p-5 shadow-xs">
                {topProducts.map((prod, idx) => (
                  <div key={prod.name}>
                    <div className="mb-1.5 flex items-center justify-between text-xs sm:text-sm">
                      <span className="font-semibold text-navy">
                        <span className="mr-2 text-meta">{idx + 1}</span>
                        {prod.name}
                      </span>
                      <span className="text-xs text-meta">
                        {prod.sold} terjual
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#FBE4E8]">
                      <div
                        className="h-full rounded-full bg-navy transition-all"
                        style={{ width: `${prod.percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </main>

      <nav
        aria-label="Navigasi pemilik"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {navItems.map(({ id, label, Icon, badge }) => {
          const active = activeMenu === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveMenu(id)}
              className={`relative flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] ${
                active ? "font-bold text-navy" : "text-meta"
              }`}
            >
              <Icon size={20} strokeWidth={active ? 2.25 : 1.75} aria-hidden />
              {badge && (
                <span className="absolute top-1.5 right-5 flex size-4 items-center justify-center rounded-full bg-navy text-[9px] font-bold text-white">
                  {badge}
                </span>
              )}
              {label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
