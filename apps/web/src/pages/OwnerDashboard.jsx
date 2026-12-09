import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  Bell,
  CircleHelp,
  LayoutGrid,
  LogOut,
  User,
  Package,
  ReceiptText,
  Store,
} from "lucide-react";
import { api } from "../lib/api.js";
import { useAuth } from "../lib/auth.jsx";
import { formatRupiah } from "../lib/format.js";
import OwnerOrdersTab from "../components/owner/OwnerOrdersTab.jsx";
import OwnerProductsTab from "../components/owner/OwnerProductsTab.jsx";
import OwnerShopsTab from "../components/owner/OwnerShopsTab.jsx";

function relativeTime(iso) {
  const diffMin = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 1) return "Baru saja";
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} jam lalu`;
  return `${Math.floor(diffHr / 24)} hari lalu`;
}

export default function OwnerDashboard() {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [activeMenu, setActiveMenu] = useState("dasbor");
  const [showNotif, setShowNotif] = useState(false);
  const [inspectOrderId, setInspectOrderId] = useState(null);

  const [dashboard, setDashboard] = useState(null);
  const [notifCount, setNotifCount] = useState({ unread_count: 0, pending_verification: 0, pending_wholesale: 0 });
  const [notifications, setNotifications] = useState([]);

  const loadDashboard = useCallback(async () => {
    try {
      const [dash, counts] = await Promise.all([
        api("/admin/dashboard"),
        api("/admin/notifications/count"),
      ]);
      setDashboard(dash);
      setNotifCount(counts);
    } catch {
      // Abaikan jika gagal sementara; user bisa pindah tab atau reload.
    }
  }, []);

  const loadNotifications = useCallback(async () => {
    try {
      setNotifications(await api("/admin/notifications?limit=10"));
    } catch {}
  }, []);

  useEffect(() => {
    loadDashboard();
    loadNotifications();
    const id = setInterval(() => {
      if (document.hidden) return;
      api("/admin/notifications/count")
        .then((c) => {
          setNotifCount((prev) => {
            if (prev.unread_count !== c.unread_count || prev.latest_at !== c.latest_at) {
              loadNotifications();
              loadDashboard();
            }
            return c;
          });
        })
        .catch(() => {});
    }, 30_000);
    return () => clearInterval(id);
  }, [loadDashboard, loadNotifications]);

  async function handleLogout() {
    await logout();
    navigate("/masuk");
  }

  function handleInspectOrder(orderId) {
    setInspectOrderId(orderId);
    setActiveMenu("pesanan");
  }

  async function handleMarkAllRead() {
    await api("/admin/notifications/read", { method: "POST", body: {} }).catch(() => {});
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setNotifCount((c) => ({ ...c, unread_count: 0 }));
    setShowNotif(false);
  }

  async function handleClickNotification(n) {
    if (!n.read) {
      await api("/admin/notifications/read", { method: "POST", body: { ids: [n.id] } }).catch(() => {});
      setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      setNotifCount((c) => ({ ...c, unread_count: Math.max(0, c.unread_count - 1) }));
    }
    setShowNotif(false);
    if (n.type === "new_order" && n.order_id) {
      handleInspectOrder(n.order_id);
    } else if (n.type === "wholesale_application") {
      setActiveMenu("warung");
    }
  }

  const pendingOrders = dashboard?.pending_verification ?? [];
  const lowStocks = dashboard?.low_stock ?? [];
  const topItems = dashboard?.top_products?.items ?? [];
  const maxTopSold = Math.max(1, ...topItems.map((p) => p.sold_qty || 0));

  const navItems = [
    { id: "dasbor", label: "Dasbor", Icon: LayoutGrid },
    { id: "pesanan", label: "Pesanan", Icon: ReceiptText, badge: notifCount.pending_verification },
    { id: "produk", label: "Produk", Icon: Package },
    { id: "warung", label: "Akun warung", Icon: Store, badge: notifCount.pending_wholesale },
  ];

  const todayText = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  return (
    <div className="flex min-h-dvh flex-col bg-cream pb-24 text-navy lg:flex-row lg:pb-0">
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
                onClick={() => {
                  setInspectOrderId(null);
                  setActiveMenu(id);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-rose-tint font-bold text-navy"
                    : "text-meta hover:bg-slate-50 hover:text-navy"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon size={18} aria-hidden />
                  {label}
                </span>
                {badge > 0 && (
                  <span className="flex size-5 items-center justify-center rounded-full bg-navy text-[11px] font-bold text-white transition-all">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto space-y-1 border-t border-line pt-4">
          <Link
            to="/akun"
            className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-meta hover:bg-slate-50 hover:text-navy"
          >
            <User size={18} aria-hidden />
            Akun saya
          </Link>
          <Link
            to="/"
            className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-meta hover:bg-slate-50 hover:text-navy"
          >
            <Store size={18} aria-hidden />
            Lihat toko
          </Link>
          <Link
            to="/panduan#pemilik"
            className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-meta hover:bg-slate-50 hover:text-navy"
          >
            <CircleHelp size={18} aria-hidden />
            Panduan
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
          {activeMenu === "pesanan" && (
            <OwnerOrdersTab
              initialSelectedOrderId={inspectOrderId}
              onClearInitialOrder={() => setInspectOrderId(null)}
              onChanged={loadDashboard}
            />
          )}

          {activeMenu === "produk" && <OwnerProductsTab onChanged={loadDashboard} />}

          {activeMenu === "warung" && <OwnerShopsTab onChanged={loadDashboard} />}

          {activeMenu === "dasbor" && (
            <>
              <div className="relative mb-8 flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-navy">Dasbor</h1>
                  <p className="mt-0.5 text-xs text-meta sm:text-sm">{todayText}</p>
                </div>

                <div className="relative flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (!showNotif) loadNotifications();
                      setShowNotif(!showNotif);
                    }}
                    className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition sm:text-sm ${
                      notifCount.unread_count === 0
                        ? "border border-line bg-white text-meta hover:text-navy"
                        : "bg-rose-tint text-navy hover:brightness-95"
                    }`}
                  >
                    <Bell size={16} aria-hidden />
                    <span>
                      {notifCount.unread_count === 0
                        ? "Tidak ada notifikasi baru"
                        : `${notifCount.unread_count} notifikasi baru`}
                    </span>
                  </button>

                  <Link
                    to="/akun"
                    className="rounded-xl border border-line bg-white p-2.5 text-meta lg:hidden"
                    aria-label="Akun saya"
                  >
                    <User size={16} aria-hidden />
                  </Link>
                  <Link
                    to="/panduan#pemilik"
                    className="rounded-xl border border-line bg-white p-2.5 text-meta lg:hidden"
                    aria-label="Panduan"
                  >
                    <CircleHelp size={16} aria-hidden />
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="rounded-xl border border-line bg-white p-2.5 text-meta lg:hidden"
                    aria-label="Keluar"
                  >
                    <LogOut size={16} />
                  </button>

                  <div
                    className={`absolute top-12 right-0 z-30 w-80 origin-top-right rounded-2xl border border-line bg-white p-4 shadow-soft transition-all duration-200 sm:w-96 ${
                      showNotif
                        ? "pointer-events-auto scale-100 opacity-100"
                        : "pointer-events-none scale-95 opacity-0"
                    }`}
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-sm font-bold text-navy">Notifikasi</span>
                      {notifCount.unread_count > 0 ? (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="text-xs font-medium text-meta underline hover:text-navy"
                        >
                          Tandai sudah dibaca
                        </button>
                      ) : (
                        <span className="text-xs text-meta">Sudah dibaca semua</span>
                      )}
                    </div>
                    <div className="space-y-2">
                      {notifications.length === 0 ? (
                        <p className="py-3 text-center text-xs text-meta">
                          Belum ada notifikasi.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n.id}
                            onClick={() => handleClickNotification(n)}
                            className={`cursor-pointer rounded-xl p-3 text-xs transition ${
                              !n.read ? "bg-rose-tint/70" : "hover:bg-slate-50"
                            }`}
                          >
                            <p className="font-semibold text-navy">
                              {n.type === "new_order"
                                ? `Pesanan baru ${n.order_code} dari ${n.customer_name}`
                                : `Pengajuan akun warung dari ${n.customer_name}`}
                            </p>
                            <p className="mt-0.5 text-meta">
                              {n.total != null ? `${formatRupiah(n.total)} · ` : ""}
                              {relativeTime(n.created_at)}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <section className="mb-8">
                <h2 className="text-base font-bold text-navy">Perlu diverifikasi</h2>
                <p className="mb-3 text-xs text-meta">
                  Bukti bayar yang belum kamu cek. Pesanan baru muncul di sini.
                </p>

                <div className="overflow-x-auto rounded-3xl bg-white p-4 shadow-soft sm:p-5">
                  {pendingOrders.length === 0 ? (
                    <p className="py-6 text-center text-xs text-meta sm:text-sm">
                      Semua pembayaran sudah diverifikasi.
                    </p>
                  ) : (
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
                            <td className="py-3.5 font-semibold text-navy">{order.code}</td>
                            <td className="py-3.5 text-navy">{order.customer_name}</td>
                            <td className="py-3.5 font-bold text-navy">{formatRupiah(order.total)}</td>
                            <td className="py-3.5 text-meta">
                              {order.fulfillment === "delivery" ? "Antar" : "Ambil di toko"}
                            </td>
                            <td className="py-3.5 text-right">
                              <span className="mr-4 text-xs text-meta">{relativeTime(order.created_at)}</span>
                              <button
                                type="button"
                                onClick={() => handleInspectOrder(order.id)}
                                className="font-semibold text-navy underline"
                              >
                                Periksa
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </section>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <section>
                  <div className="mb-3 flex items-baseline justify-between">
                    <div>
                      <h2 className="text-base font-bold text-navy">Stok menipis</h2>
                      <p className="text-xs text-meta">Produk yang stoknya sama atau di bawah batas.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveMenu("produk")}
                      className="text-xs font-semibold text-navy underline"
                    >
                      Lihat semua
                    </button>
                  </div>

                  <div className="divide-y divide-line rounded-3xl bg-white px-5 py-2 shadow-soft">
                    {lowStocks.length === 0 ? (
                      <p className="py-6 text-center text-xs text-meta">Semua stok aman.</p>
                    ) : (
                      lowStocks.map((item) => (
                        <div key={item.id} className="flex items-center justify-between py-3.5">
                          <div>
                            <p className="text-sm font-semibold text-navy">{item.name}</p>
                            <p className="text-xs text-meta">{item.unit_label || item.unit}</p>
                          </div>
                          <div className="flex items-center gap-3">
                            {item.stock === 0 ? (
                              <span className="rounded-full bg-bad-tint px-2.5 py-0.5 text-xs font-semibold text-bad">
                                Habis
                              </span>
                            ) : (
                              <span className="rounded-full bg-warn-tint px-2.5 py-0.5 text-xs font-semibold text-warn">
                                Sisa {item.stock}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => setActiveMenu("produk")}
                              className="text-xs font-semibold text-navy underline"
                            >
                              Ubah stok
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                <section>
                  <div className="mb-3">
                    <h2 className="text-base font-bold text-navy">Paling sering dibeli</h2>
                    <p className="text-xs text-meta">Berdasarkan data penjualan toko.</p>
                  </div>

                  <div className="space-y-4 rounded-3xl bg-white p-5 shadow-soft">
                    {topItems.length === 0 ? (
                      <p className="py-4 text-center text-xs text-meta">Belum ada data penjualan.</p>
                    ) : (
                      topItems.map((prod, idx) => (
                        <div key={prod.id}>
                          <div className="mb-1.5 flex items-center justify-between text-xs sm:text-sm">
                            <span className="font-semibold text-navy">
                              <span className="mr-2 text-meta">{idx + 1}</span>
                              {prod.name}
                            </span>
                            <span className="text-xs text-meta">{prod.sold_qty} terjual</span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-rose-tint">
                            <div
                              className="h-full rounded-full bg-navy transition-all"
                              style={{ width: `${Math.round((prod.sold_qty / maxTopSold) * 100)}%` }}
                            />
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>
              </div>
            </>
          )}
        </div>
      </main>

      <nav
        aria-label="Navigasi pemilik"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-line bg-white py-1.5 pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {navItems.map(({ id, label, Icon, badge }) => {
          const active = activeMenu === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setInspectOrderId(null);
                setActiveMenu(id);
              }}
              className="flex flex-col items-center justify-center gap-1 py-1 text-[11px]"
            >
              <span
                className={`relative flex h-8 w-14 items-center justify-center rounded-full transition-colors ${
                  active ? "bg-slate-200/80 text-navy" : "text-meta"
                }`}
              >
                <Icon size={20} strokeWidth={active ? 2.25 : 1.75} aria-hidden />
                {badge > 0 && (
                  <span className="absolute -top-1 right-1 flex min-w-5 items-center justify-center rounded-full bg-navy px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {badge}
                  </span>
                )}
              </span>
              <span className={active ? "font-bold text-navy" : "font-medium text-meta"}>
                {label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
